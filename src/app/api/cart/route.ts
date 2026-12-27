import { NextResponse } from 'next/server';
import { cartSchema, totals } from '@/lib/pricing';
import { convert, effectiveCurrency, getRates } from '@/lib/currency';
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const items = cartSchema.safeParse(b?.items);
  if (!items.success) return NextResponse.json({ error: 'Invalid cart' }, { status: 400 });
  const country = String(b?.country ?? 'KE').slice(0, 2).toUpperCase();
  const t = await totals(items.data, country, b?.coupon, b?.rateId);
  const rates = await getRates(); const cur = effectiveCurrency(String(b?.currency ?? 'KES'), rates);
  const c = (n: number) => convert(n, cur, rates);
  return NextResponse.json({ ...t, currency: cur, display: { subtotal: c(t.subtotal), discount: c(t.discountKes), shipping: c(t.shippingKes), total: c(t.totalKes) }, lines: t.lines.map((l) => ({ ...l, unit: c(l.unitKes), line: c(l.lineKes) })) });
}
