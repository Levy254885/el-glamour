import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/firebase-admin';
import { audit, requireAdmin } from '@/lib/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { revalidatePath } from 'next/cache';
import { releaseReservation } from '@/lib/inventory';
import { sendEmail, templates } from '@/lib/email';
import { payments } from '@/lib/payments';
import { settleOrderById } from '@/lib/settle';

const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('note'), text: z.string().min(1).max(1000) }),
  z.object({ type: z.literal('item_status'), idx: z.number().int().min(0), status: z.enum(['reserved', 'awaiting_sourcing', 'sourcing', 'ready', 'cancelled']) }),
  z.object({ type: z.literal('ship'), idxs: z.array(z.number().int().min(0)).min(1), trackingNumber: z.string().min(2).max(80), carrier: z.string().max(60).optional() }),
  z.object({ type: z.literal('deliver'), idxs: z.array(z.number().int().min(0)).min(1) }),
  z.object({ type: z.literal('procurement'), procurementId: z.string(), status: z.enum(['awaiting_sourcing', 'supplier_contacted', 'confirmed', 'purchased', 'in_transit', 'received', 'quality_check', 'ready_for_dispatch', 'cancelled']), customerNote: z.string().max(300).optional(), expectedArrival: z.string().max(20).optional(), costKes: z.number().min(0).optional(), supplierId: z.string().max(100).optional() }),
  z.object({ type: z.literal('cancel') }),
  z.object({ type: z.literal('reverify') }),
  z.object({ type: z.literal('refund'), amountKes: z.number().positive().optional(), note: z.string().max(300).optional() }),
]);

type OrderItem = { status: string; [k: string]: any };
function rollup(items: Array<{ status: string }>, fallback: string) {
  const live = items.filter((i) => i.status !== 'cancelled'); if (!live.length) return 'cancelled';
  if (live.every((i) => i.status === 'delivered')) return 'delivered';
  if (live.every((i) => i.status === 'shipped' || i.status === 'delivered')) return 'shipped';
  if (live.some((i) => i.status === 'shipped' || i.status === 'delivered')) return 'partially_shipped';
  if (live.every((i) => i.status === 'ready')) return 'ready_for_dispatch';
  if (live.some((i) => i.status === 'awaiting_sourcing' || i.status === 'sourcing')) return 'sourcing';
  return fallback === 'pending_payment' ? fallback : 'processing';
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin(req, 'orders');
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await params;
  const a = action.safeParse(await req.json().catch(() => null));
  if (!a.success) return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  const firestore = db(); const ref = firestore.collection('orders').doc(id);
  const snap = await ref.get(); if (!snap.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const o = snap.data()!; const items = [...o.items] as OrderItem[]; const x = a.data;
  const paid = o.paymentStatus === 'paid';
  let msg: [string, string] | null = null; let note: string | undefined;

  if (x.type === 'note') { await ref.update({ notes: [...(o.notes ?? []), { text: x.text, by: actor.email ?? actor.uid, at: Date.now() }] }); }
  else if (x.type === 'cancel') {
    if (o.status === 'cancelled' || o.status === 'refunded') return NextResponse.json({ error: 'Already closed' }, { status: 409 });
    if (items.some((i) => i.status === 'shipped' || i.status === 'delivered')) return NextResponse.json({ error: 'Items already shipped' }, { status: 409 });
    if (!paid) {
      await releaseReservation(firestore, id, 'admin_cancel'); // unpaid: just release the hold
      items.forEach((i) => (i.status = 'cancelled'));
      await ref.update({ items, status: 'cancelled', paymentStatus: 'cancelled', updatedAt: Date.now() });
      note = 'Order cancelled — the held stock was released.';
    } else {
      // Paid: stock was already deducted at payment, so put every unshipped stocked item back — once only (guarded per item).
      const restocked = await firestore.runTransaction(async (tx) => {
        const cur = (await tx.get(ref)).data()!; if (cur.status === 'cancelled') return -1;
        const its = cur.items as OrderItem[]; let n = 0;
        its.forEach((it) => {
          if (it.fulfilment === 'stocked' && !it.restocked && it.status !== 'cancelled') {
            tx.update(firestore.collection('inventory').doc(it.sku), { onHand: FieldValue.increment(it.qty) });
            tx.set(firestore.collection('inventory_movements').doc(), { sku: it.sku, type: 'restock', qty: it.qty, orderId: id, reason: 'Order cancelled', by: actor.uid, at: Date.now() });
            it.restocked = true; n += it.qty;
          }
          it.status = 'cancelled';
        });
        tx.update(ref, { items: its, status: 'cancelled', updatedAt: Date.now() });
        return n;
      });
      if (restocked === -1) return NextResponse.json({ error: 'Already closed' }, { status: 409 });
      const procs = await firestore.collection('procurement').where('orderId', '==', id).get();
      await Promise.all(procs.docs.filter((d) => d.data().status !== 'cancelled').map((d) => d.ref.update({ status: 'cancelled', updatedAt: Date.now() })));
      note = restocked > 0 ? `Order cancelled — ${restocked} item${restocked === 1 ? '' : 's'} returned to stock.` : 'Order cancelled (no stocked items to return).';
      revalidatePath('/', 'layout'); // product pages stop showing "sold out" straight away
    }
  } else if (x.type === 'reverify') {
    const r = await settleOrderById(id, 'admin-reverify');
    await audit(actor, 'order:reverify', id, { result: r.status });
    return NextResponse.json({ ok: true, payment: r.status, message: `Payment check: ${r.status.replace(/_/g, ' ')}` });
  } else if (!paid) return NextResponse.json({ error: 'Order is not paid' }, { status: 409 });
  else if (x.type === 'item_status') { if (!items[x.idx]) return NextResponse.json({ error: 'No such item' }, { status: 404 }); items[x.idx].status = x.status; await ref.update({ items, status: rollup(items, o.status), updatedAt: Date.now() }); }
  else if (x.type === 'ship') {
    for (const i of x.idxs) { const it = items[i]; if (!it || !['reserved', 'ready'].includes(it.status)) return NextResponse.json({ error: `Item ${i + 1} is not ready to ship (sourced items must be marked ready first)` }, { status: 409 }); }
    x.idxs.forEach((i) => { items[i].status = 'shipped'; items[i].trackingNumber = x.trackingNumber; items[i].carrier = x.carrier ?? null; items[i].shippedAt = Date.now(); });
    const status = rollup(items, o.status);
    await ref.update({ items, status, updatedAt: Date.now() });
    msg = ['Your order has shipped', `${x.idxs.length} item(s) are on their way. Tracking number: ${x.trackingNumber}.`];
  } else if (x.type === 'deliver') {
    x.idxs.forEach((i) => { if (items[i]?.status === 'shipped') items[i].status = 'delivered'; });
    const status = rollup(items, o.status); await ref.update({ items, status, updatedAt: Date.now() });
    if (status === 'delivered') msg = ['Delivered', 'your order has been delivered.'];
  } else if (x.type === 'procurement') {
    const pr = firestore.collection('procurement').doc(x.procurementId); const ps = await pr.get();
    if (!ps.exists || ps.data()!.orderId !== id) return NextResponse.json({ error: 'Procurement record not found' }, { status: 404 });
    await pr.update({ status: x.status, customerNote: x.customerNote ?? '', expectedArrival: x.expectedArrival ?? null, costKes: x.costKes ?? null, supplierId: x.supplierId ?? null, updatedAt: Date.now() });
    const idx = ps.data()!.itemIdx as number;
    if (x.status === 'ready_for_dispatch') items[idx].status = 'ready';
    else if (x.status === 'cancelled') items[idx].status = 'cancelled';
    else if (items[idx].status !== 'shipped' && items[idx].status !== 'delivered') items[idx].status = 'sourcing';
    await ref.update({ items, status: rollup(items, o.status), updatedAt: Date.now() });
    if (['confirmed', 'in_transit', 'received', 'ready_for_dispatch'].includes(x.status)) msg = ['Sourcing update', `${items[idx].name}: ${x.customerNote || x.status.replace(/_/g, ' ')}.`];
  } else if (x.type === 'refund') {
    const pay = (await firestore.collection('payments').where('orderId', '==', id).get()).docs.map((d) => d.data()).find((p) => p.status === 'successful' && !p.duplicate);
    if (!pay) return NextResponse.json({ error: 'No successful payment found for this order' }, { status: 404 });
    const minor = x.amountKes ? Math.min(pay.amountMinor, Math.round((x.amountKes / o.totalKes) * pay.amountMinor)) : undefined;
    const res = await payments.refund({ reference: pay.reference, amountMinor: minor, currency: pay.currency, refundReference: `RF-${id}-${(o.refunds?.length ?? 0) + 1}`, note: x.note });
    if (!res.ok) return NextResponse.json({ error: `Refund was not accepted by the payment provider${res.message ? `: ${res.message}` : ''}` }, { status: 502 });
    await ref.update({ refunds: [...(o.refunds ?? []), { amountKes: x.amountKes ?? o.totalKes, note: x.note ?? '', providerStatus: res.status ?? null, at: Date.now(), by: actor.uid }], ...(x.amountKes ? {} : { status: 'refunded' }), updatedAt: Date.now() });
  }
  await audit(actor, `order:${x.type}`, id, { ...x });
  if (msg) await sendEmail(o.email, templates.update(o.number, o.name, msg[0], msg[1]));
  return NextResponse.json({ ok: true, message: note });
}
