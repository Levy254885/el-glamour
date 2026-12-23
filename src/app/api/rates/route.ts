import { NextResponse } from 'next/server';
import { getRates, DISPLAY_CURRENCIES, COUNTRY_CURRENCY } from '@/lib/currency';
import { getSiteSettings } from '@/lib/site-settings';
export async function GET(req: Request) {
  const [r, site] = await Promise.all([getRates(), getSiteSettings()]);
  const allow = new Set(['KES', ...site.currencies]);
  const country = (req.headers.get('x-vercel-ip-country') ?? req.headers.get('cf-ipcountry') ?? '').toUpperCase();
  const list = DISPLAY_CURRENCIES.filter((c) => allow.has(c) && (c === 'KES' || r?.rates[c]));
  const sug = COUNTRY_CURRENCY[country] ?? 'KES';
  return NextResponse.json({ available: r ? list : ['KES'], rates: r?.rates ? Object.fromEntries(list.filter((c) => c !== 'KES').map((c) => [c, r.rates[c]])) : {}, suggested: list.includes(sug) ? sug : 'KES', country, fetchedAt: r?.fetchedAt ?? null }, { headers: { 'Cache-Control': 'private, max-age=1800' } });
}
