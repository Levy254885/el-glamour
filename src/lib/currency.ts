import { adminConfigured, db } from './firebase-admin';
export const BASE = process.env.NEXT_PUBLIC_BASE_CURRENCY ?? 'KES';
export const DISPLAY_CURRENCIES = ['KES', 'USD', 'GBP', 'EUR', 'UGX', 'TZS'];
const ZERO_DECIMAL = new Set(['UGX', 'TZS', 'KES']);
export const COUNTRY_CURRENCY: Record<string, string> = { KE: 'KES', UG: 'UGX', TZ: 'TZS', GB: 'GBP', US: 'USD', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', IE: 'EUR' };

type Rates = { base: string; rates: Record<string, number>; fetchedAt: number };
let mem: Rates | null = null;
const TTL = 6 * 3600_000;

/** Returns live rates (cached 6h in memory + Firestore). Returns null if unavailable — callers must then fall back to base currency. */
export async function getRates(): Promise<Rates | null> {
  if (mem && Date.now() - mem.fetchedAt < TTL) return mem;
  try {
    const key = process.env.EXCHANGE_RATE_API_KEY;
    if (key) {
      const r = await fetch(`${process.env.EXCHANGE_RATE_API_URL ?? 'https://v6.exchangerate-api.com/v6'}/${key}/latest/${BASE}`, { next: { revalidate: 21600 } });
      if (r.ok) {
        const j = await r.json();
        if (j.conversion_rates) {
          mem = { base: BASE, rates: j.conversion_rates, fetchedAt: Date.now() };
          if (adminConfigured) await db().collection('exchange_rates').doc('latest').set(mem);
          return mem;
        }
      }
    }
    if (adminConfigured) {
      const s = await db().collection('exchange_rates').doc('latest').get();
      if (s.exists) { mem = s.data() as Rates; return mem; }
    }
  } catch { /* fall through */ }
  return null;
}
export function convert(kes: number, to: string, rates: Rates | null): number {
  if (to === BASE || !rates?.rates[to]) return kes;
  const v = kes * rates.rates[to];
  return ZERO_DECIMAL.has(to) ? Math.round(v) : Math.round(v * 100) / 100;
}
export function effectiveCurrency(want: string, rates: Rates | null) { return want === BASE || rates?.rates[want] ? want : BASE; }
export function fmt(amount: number, currency: string) {
  return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: ZERO_DECIMAL.has(currency) ? 0 : 2 }).format(amount);
}
/** Currency actually charged via the payment provider. Unsupported display currencies settle in the fallback currency. */
export function settlementCurrency(display: string) {
  const ok = (process.env.PAYSTACK_SETTLEMENT_CURRENCIES ?? 'KES').split(',').map((s) => s.trim());
  return ok.includes(display) ? display : (process.env.PAYSTACK_FALLBACK_CURRENCY ?? 'KES');
}
