/** Provider-neutral payment types. Add a new gateway by implementing PaymentProvider and registering it in ./index.ts */
export type PaymentState = 'success' | 'pending' | 'failed' | 'cancelled';

export interface InitParams {
  reference: string; amountMinor: number; currency: string; email: string; name: string; phone?: string;
  country: string; callbackUrl: string; orderId: string; orderNumber: string;
}
export interface VerifiedPayment {
  providerId: string; reference: string; state: PaymentState; amountMinor: number; currency: string;
  channel?: string; paidAt?: number | null; gatewayResponse?: string;
}
export interface RefundParams { reference: string; amountMinor?: number; currency: string; refundReference: string; note?: string }
export interface RefundResult { ok: boolean; duplicate?: boolean; status?: string; message?: string }

export interface PaymentProvider {
  name: string;
  configured(): boolean;
  /** Server-side initialisation; returns the hosted payment page URL. */
  initialize(p: InitParams): Promise<{ url: string }>;
  /** Server-to-server verification. Returns null when the provider cannot confirm (network/API error or unknown reference). */
  verify(reference: string): Promise<VerifiedPayment | null>;
  /** Checks a webhook's signature against the RAW request body. */
  verifyWebhook(rawBody: string, headers: Headers): boolean;
  refund(p: RefundParams): Promise<RefundResult>;
}
