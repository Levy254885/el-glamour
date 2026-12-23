import { NextResponse } from 'next/server';
import { sweepExpiredReservations } from '@/lib/reservation-sweep';
import { reconcilePendingPayments } from '@/lib/settle';
import { db } from '@/lib/firebase-admin';
// Daily (Vercel Hobby). 1) re-verify unpaid/expired orders with the payment provider so a missed webhook never loses a payment, 2) release expired stock holds.
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const reconciled = await reconcilePendingPayments(40).catch((e) => { console.error('[cron] reconcile failed', (e as Error).message); return { checked: 0, recovered: 0, error: true }; });
  const released = await sweepExpiredReservations(50);
  const old = await db().collection('rate_limits').where('expiresAt', '<', Date.now()).limit(400).get().catch(() => null); // housekeeping: expired rate-limit counters
  if (old && !old.empty) { const b = db().batch(); old.docs.forEach((d) => b.delete(d.ref)); await b.commit(); }
  return NextResponse.json({ reconciled, released, rateLimitCountersCleared: old?.size ?? 0 });
}
