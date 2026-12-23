import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { settleOrderById } from '@/lib/settle';
import { rateLimit } from '@/lib/rate-limit';
// Called by the order page after the customer returns from the payment page. It only triggers a server-to-server check;
// the browser never sets payment state, and the secret order token is required.
export async function POST(req: Request) {
  if (!rateLimit(req, 'verify', 20)) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  const { orderId, token } = await req.json().catch(() => ({}));
  if (!orderId || !token) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const s = await db().collection('orders').doc(String(orderId)).get();
  if (!s.exists || s.data()!.accessToken !== token) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(await settleOrderById(String(orderId), 'redirect-verify'));
}
