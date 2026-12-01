import { NextResponse } from 'next/server';
import { getRates, DISPLAY_CURRENCIES, COUNTRY_CURRENCY } from '@/lib/currency';
export async function GET(req: Request) {
  const r = await getRates();
  const country = req.headers.get('x-vercel-ip-country') ?? '';
  return NextResponse.json({ available: r ? DISPLAY_CURRENCIES.filter((c) => c === 'KES' || r.rates[c]) : ['KES'], rates: r?.rates ? Object.fromEntries(DISPLAY_CURRENCIES.filter((c) => r.rates[c]).map((c) => [c, r.rates[c]])) : {}, suggested: COUNTRY_CURRENCY[country] ?? 'KES', country, fetchedAt: r?.fetchedAt ?? null });
}
