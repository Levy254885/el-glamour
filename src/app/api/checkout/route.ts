import { NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { adminConfigured, db } from '@/lib/firebase-admin';
import { verifyUser } from '@/lib/auth';
import { cartSchema, totals } from '@/lib/pricing';
import { reserveInTx, releaseReservation } from '@/lib/inventory';
import { convert, getRates, effectiveCurrency, settlementCurrency } from '@/lib/currency';
import { payments } from '@/lib/payments';
import { toMinor } from '@/lib/payments/paystack-utils';
import { rateLimitShared, tooMany } from '@/lib/rate-limit';
import { sendEmail, templates } from '@/lib/email';

const body = z.object({
  items: cartSchema, coupon: z.string().max(40).optional(), rateId: z.string().max(80), currency: z.string().length(3).default('KES'),
  email: z.string().email(), name: z.string().min(2).max(100), phone: z.string().min(7).max(20),
  country: z.string().length(2), city: z.string().min(1).max(80), region: z.string().max(80).optional(), address: z.string().min(4).max(200),
  postal: z.string().max(20).optional(), notes: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  const rl = await rateLimitShared(req, 'checkout', 10, 600); // 10 checkout attempts per 10 minutes per visitor
  if (!rl.ok) return tooMany(rl.retryAfter);
  if (!adminConfigured) return NextResponse.json({ error: 'Store backend is not configured yet (Firebase Admin credentials missing).' }, { status: 503 });
  if (!payments.configured()) return NextResponse.json({ error: 'Payments are not activated yet (Paystack key missing).' }, { status: 503 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Please check your details', issues: parsed.error.flatten().fieldErrors }, { status: 400 });
  const d = parsed.data; const user = await verifyUser(req);

  // Everything financial is recomputed here from server data.
  const t = await totals(d.items, d.country.toUpperCase(), d.coupon, d.rateId);
  if (!t.lines.length) return NextResponse.json({ error: 'Your bag is empty' }, { status: 400 });
  const bad = t.lines.find((l) => !l.available);
  if (bad) return NextResponse.json({ error: `${bad.name}: ${bad.message}` }, { status: 409 });
  if (!t.rate) return NextResponse.json({ error: 'Please choose a delivery option' }, { status: 400 });
  if (t.couponError) return NextResponse.json({ error: t.couponError }, { status: 400 });

  const rates = await getRates();
  const display = effectiveCurrency(d.currency, rates);
  const charge = settlementCurrency(display);
  const chargeAmount = convert(t.totalKes, charge, rates);
  const chargeAmountMinor = toMinor(chargeAmount);
  if (charge !== 'KES' && !rates?.rates[charge]) return NextResponse.json({ error: 'Exchange rate unavailable; please pay in KES' }, { status: 503 });

  const firestore = db();
  const orderRef = firestore.collection('orders').doc();
  const number = 'EL' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
  const txRef = `EL-${orderRef.id}-${randomUUID().slice(0, 8)}`;
  const accessToken = randomUUID();
  const stockLines = t.lines.filter((l) => l.fulfilment === 'stocked').map((l) => ({ sku: l.sku, qty: l.qty, productId: l.productId }));

  try {
    await firestore.runTransaction(async (tx) => {
      if (stockLines.length) await reserveInTx(tx, firestore, orderRef.id, stockLines);
      tx.set(orderRef, {
        number, uid: user?.uid ?? null, accessToken, email: d.email, name: d.name, phone: d.phone,
        shippingAddress: { country: d.country.toUpperCase(), city: d.city, region: d.region ?? '', address: d.address, postal: d.postal ?? '', notes: d.notes ?? '' },
        status: 'pending_payment',
        items: t.lines.map((l, i) => ({ idx: i, productId: l.productId, sku: l.sku, name: l.name, size: l.size, color: l.color, qty: l.qty, unitKes: l.unitKes, fulfilment: l.fulfilment, status: 'awaiting_payment', procurementId: null, trackingNumber: null })),
        subtotalKes: t.subtotal, discountKes: t.discountKes, couponCode: t.couponCode ?? null, shippingKes: t.shippingKes, shippingRate: t.rate!.name, totalKes: t.totalKes,
        displayCurrency: display, chargeCurrency: charge, chargeAmount, chargeAmountMinor, paymentProvider: payments.name, txRef, txRefs: [txRef], paymentStatus: 'pending', createdAt: Date.now(), updatedAt: Date.now(),
      });
    });
  } catch (e) {
    const m = (e as Error).message;
    if (m.startsWith('OUT_OF_STOCK')) return NextResponse.json({ error: 'An item just sold out. Please review your bag.' }, { status: 409 });
    console.error(e); return NextResponse.json({ error: 'Could not create order' }, { status: 500 });
  }

  try {
    const orderUrl = `${process.env.NEXT_PUBLIC_APP_URL}/order/${orderRef.id}?t=${accessToken}`;
    const { url: link } = await payments.initialize({ reference: txRef, amountMinor: chargeAmountMinor, currency: charge, email: d.email, name: d.name, phone: d.phone, country: d.country.toUpperCase(), callbackUrl: orderUrl, orderId: orderRef.id, orderNumber: number });
    await sendEmail(d.email, templates.orderConfirmation(number, d.name, `${chargeAmount} ${charge}`, orderUrl));
    return NextResponse.json({ link, orderId: orderRef.id, chargeCurrency: charge, chargeAmount });
  } catch (e) {
    console.error('[checkout] payment initialisation failed', (e as Error).message);
    await releaseReservation(firestore, orderRef.id, 'payment_init_failed');
    await orderRef.update({ status: 'cancelled', paymentStatus: 'failed', updatedAt: Date.now() });
    return NextResponse.json({ error: 'Could not start payment. Please try again.' }, { status: 502 });
  }
}
