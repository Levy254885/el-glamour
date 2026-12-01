import { adminConfigured, db } from './firebase-admin';
import { releaseReservation } from './inventory';
import { settleOrderPayment } from './settle';

/** Releases expired stock reservations (re-checking payment first so a paid order is never released). */
export async function sweepExpiredReservations(limit = 50): Promise<number> {
  const firestore = db();
  const q = await firestore.collection('inventory_reservations').where('status', '==', 'active').where('expiresAt', '<', Date.now()).limit(limit).get();
  let released = 0;
  for (const d of q.docs) {
    const o = (await firestore.collection('orders').doc(d.id).get()).data();
    if (o?.txRef) { const r = await settleOrderPayment(o.txRef, 'sweep').catch(() => null); if (r?.ok && r.status === 'paid') continue; }
    await releaseReservation(firestore, d.id, 'expired');
    await firestore.collection('orders').doc(d.id).update({ status: 'cancelled', paymentStatus: 'expired', updatedAt: Date.now() });
    released++;
  }
  return released;
}

let last = 0;
/** Hobby-plan cron runs once a day, so expired holds are also swept on demand (at most once a minute per server instance). */
export async function maybeSweep() {
  if (!adminConfigured || Date.now() - last < 60_000) return;
  last = Date.now();
  await sweepExpiredReservations(20).catch((e) => console.error('[sweep]', e));
}
