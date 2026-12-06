import { NextResponse } from 'next/server';
import { settleOrderPayment } from '@/lib/settle';
export async function POST(req: Request) {
  const sig = req.headers.get('verif-hash');
  if (!process.env.FLW_WEBHOOK_HASH || sig !== process.env.FLW_WEBHOOK_HASH) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const evt = await req.json().catch(() => null);
  const txRef: string | undefined = evt?.data?.tx_ref ?? evt?.txRef;
  if (!txRef) return NextResponse.json({ ok: true });
  // Never trust the webhook body: settleOrderPayment re-verifies with Flutterwave.
  await settleOrderPayment(txRef, 'webhook', evt);
  return NextResponse.json({ ok: true });
}
