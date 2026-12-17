import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase-admin';
import { payments } from './payments';
import { decideSettlement } from './payments/paystack-utils';
import type { VerifiedPayment } from './payments/types';
import { sendEmail, templates } from './email';

export type SettleStatus = 'paid' | 'pending' | 'failed' | 'cancelled' | 'duplicate' | 'on_hold' | 'mismatch' | 'order_not_found' | 'verification_unavailable';
export interface SettleResult { ok: boolean; status: SettleStatus }
const DAY = 86_400_000;

function paymentDoc(orderId: string, order: Record<string, any>, v: VerifiedPayment, extra: Record<string, unknown> = {}) {
  return { provider: payments.name, orderId, orderNumber: order.number, reference: v.reference, providerId: v.providerId, amountMinor: v.amountMinor, amount: v.amountMinor / 100, currency: v.currency, method: v.channel ?? null, gatewayResponse: v.gatewayResponse ?? null, status: 'successful', paidAt: v.paidAt ?? Date.now(), recordedAt: Date.now(), ...extra };
}

/**
 * Idempotent settlement for one transaction reference. Safe to call from the webhook, the post-redirect check, the cron reconciler and the admin button.
 * The browser never decides payment state: every outcome comes from a server-to-server verification with the provider.
 */
export async function settleByReference(reference: string, source: string): Promise<SettleResult> {
  const f = db();
  const byRef = await f.collection('orders').where('txRefs', 'array-contains', reference).limit(1).get();
  const snap = byRef.docs[0] ?? (await f.collection('orders').where('txRef', '==', reference).limit(1).get()).docs[0];
  if (!snap) { console.warn('[payments] no order for reference', reference, source); return { ok: false, status: 'order_not_found' }; }
  const orderRef = snap.ref; const order = snap.data();

  let v: VerifiedPayment | null = null;
  try { v = await payments.verify(reference); } catch (e) { console.error('[payments] verification error', { reference, source, error: (e as Error).message }); }
  await f.collection('payment_events').add({ reference, orderId: orderRef.id, source, provider: payments.name, at: Date.now(), verified: v ? { state: v.state, amountMinor: v.amountMinor, currency: v.currency, channel: v.channel ?? null, providerId: v.providerId } : null });
  if (!v) return { ok: false, status: 'verification_unavailable' };

  const expectedMinor = order.chargeAmountMinor ?? Math.round(order.chargeAmount * 100);
  const action = decideSettlement({ paymentStatus: order.paymentStatus, status: order.status, paidReference: order.paidReference ?? null, expectedMinor, expectedCurrency: order.chargeCurrency, isLatestAttempt: order.txRef === reference }, v);
  console.info('[payments]', { reference, source, state: v.state, action, order: order.number });

  switch (action) {
    case 'already_paid': return { ok: true, status: 'paid' };
    case 'ignore': return { ok: true, status: order.paymentStatus === 'paid' ? 'paid' : order.paymentStatus === 'failed' ? 'failed' : order.paymentStatus === 'cancelled' ? 'cancelled' : 'pending' };
    case 'duplicate':
      await f.collection('payments').doc(`ps_${v.providerId}`).set(paymentDoc(orderRef.id, order, v, { duplicate: true }), { merge: true });
      await orderRef.update({ needsReview: 'Customer paid more than once for this order — refund the duplicate payment.', duplicatePayments: FieldValue.arrayUnion({ reference, providerId: v.providerId, amountMinor: v.amountMinor, at: Date.now() }), updatedAt: Date.now() });
      return { ok: true, status: 'duplicate' };
    case 'mismatch':
      console.error('[payments] AMOUNT/CURRENCY MISMATCH', { reference, expectedMinor, expectedCurrency: order.chargeCurrency, got: v.amountMinor, gotCurrency: v.currency });
      await f.collection('payments').doc(`ps_${v.providerId}`).set(paymentDoc(orderRef.id, order, v, { status: 'mismatch' }), { merge: true });
      await orderRef.update({ needsReview: `Payment ${reference} does not match the order amount/currency. Not marked paid.`, paymentFlag: 'amount_mismatch', updatedAt: Date.now() });
      return { ok: true, status: 'mismatch' };
    case 'mark_failed': {
      const first = order.paymentStatus !== 'failed';
      await orderRef.update({ paymentStatus: 'failed', paymentFailureReason: v.gatewayResponse ?? null, updatedAt: Date.now() });
      if (first) await sendEmail(order.email, templates.paymentFailed(order.number, order.name));
      return { ok: true, status: 'failed' };
    }
    case 'mark_cancelled': await orderRef.update({ paymentStatus: 'cancelled', updatedAt: Date.now() }); return { ok: true, status: 'cancelled' };
    case 'mark_pending': await orderRef.update({ paymentStatus: 'pending', updatedAt: Date.now() }); return { ok: true, status: 'pending' };
  }

  // action is 'pay' | 'late_pay' -> one transaction claims the paid transition, commits stock and creates procurement records.
  const resRef = f.collection('inventory_reservations').doc(orderRef.id);
  const outcome = await f.runTransaction(async (tx) => {
    const os = await tx.get(orderRef); const o = os.data()!;
    if (o.paymentStatus === 'paid') return 'already' as const;
    const rs = await tx.get(resRef); const r = rs.data();
    const stocked: Array<{ sku: string; qty: number }> = (o.items as any[]).filter((i) => i.fulfilment === 'stocked').map((i) => ({ sku: i.sku, qty: i.qty }));
    const reservationActive = rs.exists && r?.status === 'active';
    let stockOk = true;
    if (!reservationActive && stocked.length) { // late payment: reservation already released, re-check live stock
      const invs = await Promise.all(stocked.map((l) => tx.get(f.collection('inventory').doc(l.sku))));
      stockOk = invs.every((s, i) => s.exists && (s.data()!.onHand - (s.data()!.reserved ?? 0)) >= stocked[i].qty);
    }
    const base = { paymentStatus: 'paid', paidReference: v!.reference, paidAt: Date.now(), updatedAt: Date.now() };
    tx.set(f.collection('payments').doc(`ps_${v!.providerId}`), paymentDoc(orderRef.id, o, v!));
    if (!stockOk) {
      tx.update(orderRef, { ...base, status: 'on_hold', needsReview: 'Payment arrived after this order was cancelled/expired and stock is no longer available. Refund or fulfil manually.' });
      return 'hold' as const;
    }
    stocked.forEach((l) => {
      const inv = f.collection('inventory').doc(l.sku);
      tx.update(inv, reservationActive ? { reserved: FieldValue.increment(-l.qty), onHand: FieldValue.increment(-l.qty) } : { onHand: FieldValue.increment(-l.qty) });
      tx.set(f.collection('inventory_movements').doc(), { sku: l.sku, type: 'sale', qty: -l.qty, orderId: orderRef.id, ...(reservationActive ? {} : { reason: 'late payment' }), at: Date.now() });
    });
    if (rs.exists && r?.status !== 'committed') tx.update(resRef, { status: 'committed', committedAt: Date.now() });
    let hasSourced = false;
    const items = (o.items as any[]).map((it) => {
      if (it.fulfilment !== 'sourced') return { ...it, status: 'reserved' };
      hasSourced = true; const pr = f.collection('procurement').doc();
      tx.set(pr, { orderId: orderRef.id, orderNumber: o.number, itemIdx: it.idx, productId: it.productId, sku: it.sku, name: it.name, qty: it.qty, status: 'awaiting_sourcing', supplierId: null, costKes: null, expectedArrival: null, customerNote: '', createdAt: Date.now() });
      return { ...it, status: 'awaiting_sourcing', procurementId: pr.id };
    });
    tx.update(orderRef, { ...base, items, status: hasSourced ? 'sourcing' : 'processing', needsReview: FieldValue.delete() });
    return 'paid' as const;
  });

  if (outcome === 'already') return { ok: true, status: 'paid' };
  if (outcome === 'paid') {
    if (order.couponCode) await f.collection('coupons').doc(order.couponCode).update({ used: FieldValue.increment(1) }).catch(() => {});
    await sendEmail(order.email, templates.paymentConfirmation(order.number, order.name));
    return { ok: true, status: 'paid' };
  }
  console.error('[payments] late payment with no stock — order on hold', order.number);
  return { ok: true, status: 'on_hold' };
}

/** Verifies every payment attempt of an order (newest first) and returns the most meaningful outcome. */
export async function settleOrderById(orderId: string, source: string): Promise<SettleResult> {
  const s = await db().collection('orders').doc(orderId).get(); const o = s.data();
  if (!o) return { ok: false, status: 'order_not_found' };
  if (o.paymentStatus === 'paid') return { ok: true, status: 'paid' };
  const refs: string[] = [...(o.txRefs ?? (o.txRef ? [o.txRef] : []))].reverse(); let first: SettleResult | null = null;
  for (const ref of refs) {
    const r = await settleByReference(ref, source);
    if (['paid', 'duplicate', 'on_hold', 'mismatch'].includes(r.status)) return r;
    first = first ?? r;
  }
  return first ?? { ok: false, status: 'order_not_found' };
}

/** Reconciliation: re-verifies recent unpaid orders (and recently expired ones) so a missed webhook never loses a payment. */
export async function reconcilePendingPayments(limit = 40) {
  const f = db(); const now = Date.now();
  const [a, b] = await Promise.all([f.collection('orders').where('status', '==', 'pending_payment').limit(limit).get(), f.collection('orders').where('paymentStatus', '==', 'expired').limit(limit).get()]);
  const docs = [...a.docs, ...b.docs].filter((d) => { const c = d.data().createdAt ?? 0; return c > now - 3 * DAY && c < now - 120_000; });
  let recovered = 0;
  for (const d of docs) { const r = await settleOrderById(d.id, 'reconcile').catch((e) => { console.error('[reconcile]', d.id, (e as Error).message); return null; }); if (r?.status === 'paid' && d.data().paymentStatus !== 'paid') recovered++; }
  return { checked: docs.length, recovered };
}
