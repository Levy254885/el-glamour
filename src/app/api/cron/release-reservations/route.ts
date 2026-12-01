import { NextResponse } from 'next/server';
import { sweepExpiredReservations } from '@/lib/reservation-sweep';
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ released: await sweepExpiredReservations(50) });
}
