// Pure helpers (no framework imports) so they can be unit-tested with `node --test`.
import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaymentState = 'success' | 'pending' | 'failed' | 'cancelled';

/** Paystack amounts are integers in the currency's smallest unit (KES 5,000 = 500000). */
export const toMinor = (amount: number) => Math.round(amount * 100);
export const fromMinor = (minor: number) => minor / 100;

/** Paystack transaction status → our state. Anything unrecognised is "pending" so it can never grant value by accident. */
export function mapPaystackStatus(status: unknown): PaymentState {
  switch (String(status ?? '').toLowerCase()) {
    case 'success': return 'success';
    case 'failed': case 'reversed': return 'failed';
    case 'abandoned': return 'cancelled';
    default: return 'pending'; // pending, ongoing, processing, queued, unknown
  }
}

const HEX512 = /^[0-9a-f]{128}$/;
const safeEq = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Legacy header `X-Paystack-Signature`: hex HMAC-SHA512 of the raw body keyed with the secret key. */
export function verifyLegacySignature(rawBody: string, header: string | null | undefined, secretKey: string): boolean {
  if (!secretKey || !header || !HEX512.test(header)) return false;
  const expected = createHmac('sha512', secretKey).update(rawBody, 'utf8').digest();
  return safeEq(expected, Buffer.from(header, 'hex'));
}

/** New header `Paystack-Signature: t=<unix>,v1=<kid>:<hex>`; HMAC-SHA512 over `${t}.${rawBody}` keyed with the whsec_ secret; 300s tolerance. */
export function verifyTimestampedSignature(rawBody: string, header: string | null | undefined, secrets: string[], nowSeconds = Math.floor(Date.now() / 1000), tolerance = 300): boolean {
  if (!header || !secrets.length) return false;
  let t: number | null = null; const sigs: string[] = [];
  for (const part of header.split(',')) {
    const i = part.indexOf('='); if (i === -1) continue;
    const k = part.slice(0, i).trim(); const v = part.slice(i + 1).trim();
    if (k === 't') { if (t !== null || !/^[0-9]+$/.test(v)) return false; t = Number(v); }
    else if (k === 'v1') { const j = v.indexOf(':'); if (j !== -1) sigs.push(v.slice(j + 1)); }
  }
  if (t === null || !sigs.length || Math.abs(nowSeconds - t) > tolerance) return false;
  for (const secret of secrets) {
    const expected = createHmac('sha512', secret).update(`${t}.`).update(rawBody, 'utf8').digest();
    for (const hex of sigs) if (HEX512.test(hex) && safeEq(expected, Buffer.from(hex, 'hex'))) return true;
  }
  return false;
}

/** If a signing secret is configured and the new header is present it MUST verify (stronger scheme wins). Otherwise fall back to the legacy header. */
export function verifyPaystackWebhook(rawBody: string, h: { signature?: string | null; legacy?: string | null }, cfg: { secretKey: string; signingSecrets: string[]; allowLegacy?: boolean }, now?: number): { ok: boolean; scheme: 'timestamped' | 'legacy' | 'none' } {
  if (h.signature && cfg.signingSecrets.length) return { ok: verifyTimestampedSignature(rawBody, h.signature, cfg.signingSecrets, now), scheme: 'timestamped' };
  if (cfg.allowLegacy !== false && h.legacy) return { ok: verifyLegacySignature(rawBody, h.legacy, cfg.secretKey), scheme: 'legacy' };
  return { ok: false, scheme: 'none' };
}

export type SettleAction = 'pay' | 'late_pay' | 'already_paid' | 'duplicate' | 'mismatch' | 'mark_failed' | 'mark_cancelled' | 'mark_pending' | 'ignore';
export interface OrderPaymentView { paymentStatus: string; status: string; paidReference?: string | null; expectedMinor: number; expectedCurrency: string; isLatestAttempt: boolean }
export interface VerifiedView { reference: string; state: PaymentState; amountMinor: number; currency: string }

/** Decides what to do with a verified payment. Money is only accepted when amount AND currency equal what the server asked for. */
export function decideSettlement(o: OrderPaymentView, v: VerifiedView): SettleAction {
  if (v.state === 'success') {
    if (v.amountMinor !== o.expectedMinor || v.currency.toUpperCase() !== o.expectedCurrency.toUpperCase()) return 'mismatch';
    if (o.paymentStatus === 'paid') return v.reference === o.paidReference ? 'already_paid' : 'duplicate';
    if (o.status === 'cancelled' || o.paymentStatus === 'expired') return 'late_pay';
    return 'pay';
  }
  if (o.paymentStatus === 'paid' || !o.isLatestAttempt) return 'ignore';
  if (v.state === 'failed') return 'mark_failed';
  if (v.state === 'cancelled') return 'mark_cancelled';
  return o.paymentStatus === 'pending' ? 'ignore' : 'mark_pending';
}
