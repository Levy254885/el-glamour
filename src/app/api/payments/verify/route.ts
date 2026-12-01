import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { settleOrderPayment } from '@/lib/settle';
import { rateLimit } from '@/lib/rate-limit';
// Called by the order page after redirect. It only triggers a server-to-server check; the browser never sets payment state.
export async function POST(req: Request) {
  if (!rateLimit(req, 'verify', 20)) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  const { orderId, token } = await req.json().catch(() => ({}));
  if (!orderId || !token) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const s = await db().collection('orders').doc(String(orderId)).get();
  if (!s.exists || s.data()!.accessToken !== token) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const r = await settleOrderPayment(s.data()!.txRef, 'redirect-verify');
  return NextResponse.json(r);
}
