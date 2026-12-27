import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { adminConfigured, db } from '@/lib/firebase-admin';
import { payments } from '@/lib/payments';
import { settleByReference } from '@/lib/settle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const raw = await req.text(); // signature is computed over the RAW body, so read it before parsing
  if (!payments.verifyWebhook(raw, req.headers)) { console.warn('[paystack webhook] rejected: bad or missing signature'); return NextResponse.json({ error: 'Invalid signature' }, { status: 401 }); }
  if (!adminConfigured) return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  let evt: { event?: string; data?: any }; try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Bad JSON' }, { status: 400 }); }
  const f = db(); const reference: string | undefined = evt.data?.reference ?? evt.data?.transaction_reference;
  // Receipt log (also shows duplicate deliveries via `count`).
  await f.collection('payment_events').doc(`wh_${createHash('sha256').update(raw).digest('hex').slice(0, 40)}`).set({ source: 'webhook-receipt', event: evt.event ?? null, reference: reference ?? null, lastAt: Date.now(), count: FieldValue.increment(1) }, { merge: true });

  try {
    if (evt.event === 'charge.success' && reference) {
      const r = await settleByReference(reference, 'webhook');
      if (r.status === 'verification_unavailable') return NextResponse.json({ error: 'Verification unavailable' }, { status: 503 }); // ask Paystack to retry
    } else if (evt.event?.startsWith('refund.') && evt.data?.transaction_reference) {
      const q = await f.collection('orders').where('txRefs', 'array-contains', String(evt.data.transaction_reference)).limit(1).get();
      if (q.docs[0]) await q.docs[0].ref.update({ refundEvents: FieldValue.arrayUnion({ event: evt.event, status: evt.data.status ?? null, amountMinor: evt.data.amount ?? null, at: Date.now() }), updatedAt: Date.now() });
    }
  } catch (e) { console.error('[paystack webhook] processing error', (e as Error).message); return NextResponse.json({ error: 'Processing error' }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
