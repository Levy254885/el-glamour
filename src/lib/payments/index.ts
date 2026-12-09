import { paystack } from './paystack';
import type { PaymentProvider } from './types';
// To add another gateway: implement PaymentProvider, register it here, and set PAYMENT_PROVIDER.
const providers: Record<string, PaymentProvider> = { paystack };
export const payments: PaymentProvider = providers[process.env.PAYMENT_PROVIDER ?? 'paystack'] ?? paystack;
export type { PaymentProvider, VerifiedPayment, PaymentState } from './types';
