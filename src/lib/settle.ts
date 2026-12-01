import { db } from './firebase-admin';
import { verifyByRef } from './flutterwave';
import { commitReservation, releaseReservation } from './inventory';
import { sendEmail, templates } from './email';

/** Idempotent: safe to call from webhook, redirect-verify and retries. */
export async function settleOrderPayment(txRef: string, source: string, raw?: unknown) {
  const firestore = db();
  const q = await firestore.collection('orders').where('txRef', '==', txRef).limit(1).get();
  if (q.empty) return { ok: false as const, reason: 'order_not_found' };
  const orderRef = q.docs[0].ref; const order = q.docs[0].data();
  const v = await verifyByRef(txRef);
  await firestore.collection('payment_events').add({ txRef, source, verified: v ?? null, raw: raw ?? null, at: Date.now() });
  if (!v) return { ok: false as const, reason: 'verification_unavailable' };
  if (order.paymentStatus === 'paid') return { ok: true as const, status: 'paid' };

  const success = v.status === 'successful' && v.currency === order.chargeCurrency && v.amount >= order.chargeAmount;
  if (!success) {
    if (v.status === 'failed' || v.status === 'cancelled') {
      await releaseReservation(firestore, orderRef.id, 'payment_failed');
      await orderRef.update({ paymentStatus: 'failed', status: 'cancelled', updatedAt: Date.now() });
      await sendEmail(order.email, templates.paymentFailed(order.number, order.name));
      return { ok: true as const, status: 'failed' };
    }
    return { ok: true as const, status: 'pending' };
  }
  // Claim the paid transition atomically so concurrent calls cannot double-process.
  const claimed = await firestore.runTransaction(async (tx) => {
    const s = await tx.get(orderRef);
    if (s.data()?.paymentStatus === 'paid') return false;
    tx.update(orderRef, { paymentStatus: 'paid' });
    tx.set(firestore.collection('payments').doc(String(v.id)), { orderId: orderRef.id, txRef, flwId: v.id, flwRef: v.flw_ref, amount: v.amount, currency: v.currency, method: v.payment_type ?? null, status: 'successful', at: Date.now() });
    return true;
  });
  if (!claimed) return { ok: true as const, status: 'paid' };

  await commitReservation(firestore, orderRef.id);
  const items: Array<Record<string, any>> = (order.items as Array<Record<string, any>>).map((it) => ({ ...it, status: it.fulfilment === 'stocked' ? 'reserved' : 'awaiting_sourcing' }));
  let hasSourced = false;
  for (const it of items) {
    if (it.fulfilment === 'sourced') {
      hasSourced = true;
      const pr = firestore.collection('procurement').doc();
      await pr.set({ orderId: orderRef.id, orderNumber: order.number, itemIdx: it.idx, productId: it.productId, sku: it.sku, name: it.name, qty: it.qty, status: 'awaiting_sourcing', supplierId: null, costKes: null, expectedArrival: null, customerNote: '', createdAt: Date.now() });
      it.procurementId = pr.id;
    }
  }
  await orderRef.update({ items, status: hasSourced ? 'sourcing' : 'processing', paidAt: Date.now(), updatedAt: Date.now() });
  if (order.couponCode) await firestore.collection('coupons').doc(order.couponCode).update({ used: (await import('firebase-admin/firestore')).FieldValue.increment(1) }).catch(() => {});
  await sendEmail(order.email, templates.paymentConfirmation(order.number, order.name));
  return { ok: true as const, status: 'paid' };
}
