import type { InitParams, PaymentProvider, RefundParams, RefundResult, VerifiedPayment } from './types';
import { mapPaystackStatus, verifyPaystackWebhook } from './paystack-utils';

const API = 'https://api.paystack.co';
const secretKey = () => { const k = process.env.PAYSTACK_SECRET_KEY?.trim(); if (!k) throw new Error('PAYSTACK_SECRET_KEY is not set'); return k; };

async function call(path: string, init?: { method?: string; body?: unknown }) {
  const res = await fetch(`${API}${path}`, {
    method: init?.method ?? 'GET', cache: 'no-store', signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${secretKey()}`, 'Content-Type': 'application/json' },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const body = await res.json().catch(() => null) as { status?: boolean; message?: string; data?: any } | null;
  return { ok: res.ok, httpStatus: res.status, body };
}

/** M-PESA is only offered for KES + Kenya (subject to Paystack account activation); cards otherwise. PAYSTACK_CHANNELS overrides. */
function channelsFor(currency: string, country: string): string[] {
  const forced = process.env.PAYSTACK_CHANNELS?.split(',').map((s) => s.trim()).filter(Boolean);
  if (forced?.length) return forced;
  return currency === 'KES' && country === 'KE' ? ['mobile_money', 'card'] : ['card'];
}

export const paystack: PaymentProvider = {
  name: 'paystack',
  configured: () => Boolean(process.env.PAYSTACK_SECRET_KEY?.trim()),

  async initialize(p: InitParams) {
    const r = await call('/transaction/initialize', { method: 'POST', body: {
      email: p.email, amount: p.amountMinor, currency: p.currency, reference: p.reference, callback_url: p.callbackUrl, channels: channelsFor(p.currency, p.country),
      metadata: { order_id: p.orderId, order_number: p.orderNumber, customer_name: p.name, customer_phone: p.phone ?? '' },
    } });
    const url = r.body?.data?.authorization_url as string | undefined;
    if (!r.ok || !r.body?.status || !url) throw new Error(`Paystack initialize failed (${r.httpStatus}): ${r.body?.message ?? 'no message'}`);
    return { url };
  },

  async verify(reference: string): Promise<VerifiedPayment | null> {
    const r = await call(`/transaction/verify/${encodeURIComponent(reference)}`);
    if (r.httpStatus === 404) return null;
    if (!r.ok || !r.body?.status || !r.body.data) throw new Error(`Paystack verify failed (${r.httpStatus}): ${r.body?.message ?? 'no message'}`);
    const d = r.body.data;
    if (String(d.reference) !== reference) return null; // never trust a response for a different transaction
    return { providerId: String(d.id), reference, state: mapPaystackStatus(d.status), amountMinor: Number(d.amount), currency: String(d.currency ?? ''), channel: d.channel ? String(d.channel) : undefined, paidAt: d.paid_at ? Date.parse(d.paid_at) || null : null, gatewayResponse: d.gateway_response ? String(d.gateway_response) : undefined };
  },

  verifyWebhook(rawBody: string, headers: Headers) {
    const signingSecrets = (process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const res = verifyPaystackWebhook(rawBody, { signature: headers.get('paystack-signature'), legacy: headers.get('x-paystack-signature') }, { secretKey: process.env.PAYSTACK_SECRET_KEY?.trim() ?? '', signingSecrets, allowLegacy: process.env.PAYSTACK_ALLOW_LEGACY_SIGNATURE !== 'false' });
    return res.ok;
  },

  async refund(p: RefundParams): Promise<RefundResult> {
    const r = await call('/refund', { method: 'POST', body: { transaction: p.reference, ...(p.amountMinor ? { amount: p.amountMinor } : {}), currency: p.currency, merchant_note: p.note, reference: p.refundReference } });
    if (r.httpStatus === 409) return { ok: true, duplicate: true, message: 'Refund already requested' }; // same refund reference = idempotent
    return { ok: r.ok && Boolean(r.body?.status), status: r.body?.data?.status, message: r.body?.message };
  },
};
