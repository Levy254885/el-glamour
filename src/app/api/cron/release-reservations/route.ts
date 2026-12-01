import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { releaseReservation } from '@/lib/inventory';
import { settleOrderPayment } from '@/lib/settle';
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const firestore = db();
  const q = await firestore.collection('inventory_reservations').where('status', '==', 'active').where('expiresAt', '<', Date.now()).limit(50).get();
  let released = 0;
  for (const d of q.docs) {
    const o = (await firestore.collection('orders').doc(d.id).get()).data();
    if (o?.txRef) { const r = await settleOrderPayment(o.txRef, 'cron').catch(() => null); if (r?.ok && r.status === 'paid') continue; }
    await releaseReservation(firestore, d.id, 'expired');
    await firestore.collection('orders').doc(d.id).update({ status: 'cancelled', paymentStatus: 'expired', updatedAt: Date.now() });
    released++;
  }
  return NextResponse.json({ released });
}
