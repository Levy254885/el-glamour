import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';

export const RESERVATION_MINUTES = 30;
export interface StockLine { sku: string; qty: number; productId: string }

/** inventory/{sku}: { productId, sku, onHand, reserved, lowStockThreshold } — available = onHand - reserved */
export async function reserveInTx(tx: Transaction, db: Firestore, orderId: string, lines: StockLine[]) {
  const refs = lines.map((l) => db.collection('inventory').doc(l.sku));
  const snaps = await Promise.all(refs.map((r) => tx.get(r)));
  snaps.forEach((s, i) => {
    const d = s.data(); const avail = (d?.onHand ?? 0) - (d?.reserved ?? 0);
    if (!s.exists || avail < lines[i].qty) throw new Error(`OUT_OF_STOCK:${lines[i].sku}`);
  });
  refs.forEach((r, i) => {
    tx.update(r, { reserved: FieldValue.increment(lines[i].qty) });
    tx.set(db.collection('inventory_movements').doc(), { sku: lines[i].sku, type: 'reserve', qty: lines[i].qty, orderId, at: Date.now() });
  });
  tx.set(db.collection('inventory_reservations').doc(orderId), { orderId, lines, status: 'active', expiresAt: Date.now() + RESERVATION_MINUTES * 60_000, createdAt: Date.now() });
}

/** Release a still-active reservation (payment failed / expired / cancelled before payment). Idempotent. */
export async function releaseReservation(db: Firestore, orderId: string, reason: string) {
  await db.runTransaction(async (tx) => {
    const ref = db.collection('inventory_reservations').doc(orderId);
    const s = await tx.get(ref); const d = s.data();
    if (!s.exists || d?.status !== 'active') return;
    (d.lines as StockLine[]).forEach((l) => {
      tx.update(db.collection('inventory').doc(l.sku), { reserved: FieldValue.increment(-l.qty) });
      tx.set(db.collection('inventory_movements').doc(), { sku: l.sku, type: 'release', qty: l.qty, orderId, reason, at: Date.now() });
    });
    tx.update(ref, { status: 'released', releasedAt: Date.now(), reason });
  });
}

/** Convert reservation into a real sale after verified payment: reserved -= qty, onHand -= qty. Idempotent. */
export async function commitReservation(db: Firestore, orderId: string) {
  await db.runTransaction(async (tx) => {
    const ref = db.collection('inventory_reservations').doc(orderId);
    const s = await tx.get(ref); const d = s.data();
    if (!s.exists || d?.status !== 'active') return;
    (d.lines as StockLine[]).forEach((l) => {
      tx.update(db.collection('inventory').doc(l.sku), { reserved: FieldValue.increment(-l.qty), onHand: FieldValue.increment(-l.qty) });
      tx.set(db.collection('inventory_movements').doc(), { sku: l.sku, type: 'sale', qty: -l.qty, orderId, at: Date.now() });
    });
    tx.update(ref, { status: 'committed', committedAt: Date.now() });
  });
}
