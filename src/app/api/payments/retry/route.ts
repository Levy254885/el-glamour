import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';
import { payments } from '@/lib/payments';
import { settleOrderById } from '@/lib/settle';
import { rateLimit } from '@/lib/rate-limit';

// Lets a customer retry payment for an order that is still waiting (failed/cancelled attempt, reservation still held). New reference per attempt.
export async function POST(req: Request) {
  if (!rateLimit(req, 'pay-retry', 6)) return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  if (!payments.configured()) return NextResponse.json({ error: 'Payments are not activated yet.' }, { status: 503 });
  const { orderId, token } = await req.json().catch(() => ({}));
  if (!orderId || !token) return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  const f = db(); const ref = f.collection('orders').doc(String(orderId)); const s = await ref.get(); const o = s.data();
  if (!o || o.accessToken !== token) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  // Last-second check so a payment that just succeeded is never charged twice.
  const settled = await settleOrderById(ref.id, 'retry-precheck');
  if (settled.status === 'paid') return NextResponse.json({ error: 'This order is already paid.' }, { status: 409 });
  if (o.status !== 'pending_payment') return NextResponse.json({ error: 'This order can no longer be paid. Please place a new order.' }, { status: 409 });
  const res = (await f.collection('inventory_reservations').doc(ref.id).get()).data();
  if (res && res.status !== 'active') return NextResponse.json({ error: 'Your items were released. Please place a new order.' }, { status: 409 });
  if (res && res.expiresAt < Date.now()) return NextResponse.json({ error: 'The hold on your items has expired. Please place a new order.' }, { status: 409 });

  const reference = `EL-${ref.id}-${randomUUID().slice(0, 8)}`;
  try {
    const { url } = await payments.initialize({ reference, amountMinor: o.chargeAmountMinor ?? Math.round(o.chargeAmount * 100), currency: o.chargeCurrency, email: o.email, name: o.name, phone: o.phone, country: o.shippingAddress?.country ?? 'KE', callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/order/${ref.id}?t=${o.accessToken}`, orderId: ref.id, orderNumber: o.number });
    await ref.update({ txRef: reference, txRefs: FieldValue.arrayUnion(reference), paymentStatus: 'pending', updatedAt: Date.now() });
    return NextResponse.json({ link: url });
  } catch (e) { console.error('[payments] retry init failed', (e as Error).message); return NextResponse.json({ error: 'Could not restart payment. Please try again.' }, { status: 502 }); }
}
