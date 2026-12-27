import { z } from 'zod';
import { db, adminConfigured } from './firebase-admin';
import { getProductById, getZones } from './data';
import type { CartItem, PricedLine, ShippingRate } from './types';
import { maybeSweep } from './reservation-sweep';

export const cartSchema = z.array(z.object({ productId: z.string().min(1).max(100), sku: z.string().min(1).max(100), qty: z.number().int().min(1).max(20) })).max(50);
const MAX_SOURCED_QTY = 5;

/** Prices every line from the server-side catalogue. Browser-supplied prices are never read. */
export async function priceLines(items: CartItem[]): Promise<PricedLine[]> {
  await maybeSweep();
  const out: PricedLine[] = [];
  for (const it of items) {
    const p = await getProductById(it.productId);
    const v = p?.variants.find((x) => x.sku === it.sku);
    if (!p || !v) { out.push({ productId: it.productId, sku: it.sku, name: 'Unavailable item', size: '', color: '', qty: it.qty, unitKes: 0, lineKes: 0, fulfilment: 'stocked', available: false, maxQty: 0, message: 'This item is no longer available' }); continue; }
    let maxQty = MAX_SOURCED_QTY;
    if (p.fulfilment === 'stocked' && adminConfigured) {
      const inv = (await db().collection('inventory').doc(v.sku).get()).data();
      maxQty = Math.max(0, Math.min(20, (inv?.onHand ?? 0) - (inv?.reserved ?? 0)));
    } else if (p.fulfilment === 'stocked') maxQty = 20; // demo mode, no inventory backend
    const ok = it.qty <= maxQty && maxQty > 0;
    out.push({ productId: p.id, sku: v.sku, name: p.name, image: p.images[0], size: v.size, color: v.color, qty: it.qty, unitKes: p.price, lineKes: p.price * it.qty, fulfilment: p.fulfilment, available: ok, maxQty, message: ok ? undefined : maxQty === 0 ? 'Out of stock' : `Only ${maxQty} available` });
  }
  return out;
}

export interface Coupon { code: string; type: 'percent' | 'fixed'; value: number; minSubtotalKes?: number; active: boolean; expiresAt?: number; usageLimit?: number; used?: number }
export async function applyCoupon(code: string | undefined, subtotal: number): Promise<{ discountKes: number; code?: string; error?: string }> {
  if (!code || !adminConfigured) return { discountKes: 0 };
  const s = await db().collection('coupons').doc(code.trim().toUpperCase()).get();
  const c = s.data() as Coupon | undefined;
  if (!c || !c.active) return { discountKes: 0, error: 'Invalid code' };
  if (c.expiresAt && c.expiresAt < Date.now()) return { discountKes: 0, error: 'Code expired' };
  if (c.usageLimit && (c.used ?? 0) >= c.usageLimit) return { discountKes: 0, error: 'Code fully redeemed' };
  if (c.minSubtotalKes && subtotal < c.minSubtotalKes) return { discountKes: 0, error: 'Minimum spend not met' };
  const d = c.type === 'percent' ? Math.round((subtotal * Math.min(c.value, 100)) / 100) : Math.min(c.value, subtotal);
  return { discountKes: d, code: s.id };
}
export async function shippingOptions(country: string, subtotal: number): Promise<(ShippingRate & { zone: string; demo?: boolean })[]> {
  const zones = await getZones();
  const z = zones.find((x) => x.countries.includes(country)) ?? zones.find((x) => x.countries.includes('*'));
  if (!z) return [];
  return z.rates.map((r) => ({ ...r, priceKes: r.freeOverKes != null && subtotal >= r.freeOverKes ? 0 : r.priceKes, zone: z.name, demo: z.demo }));
}
export async function totals(items: CartItem[], country: string, couponCode?: string, rateId?: string) {
  const lines = await priceLines(items);
  const subtotal = lines.reduce((a, l) => a + l.lineKes, 0);
  const coupon = await applyCoupon(couponCode, subtotal);
  const options = await shippingOptions(country, subtotal - coupon.discountKes);
  const rate = options.find((o) => o.id === rateId) ?? null;
  const shipping = rate?.priceKes ?? 0;
  return { lines, subtotal, discountKes: coupon.discountKes, couponCode: coupon.code, couponError: coupon.error, options, rate, shippingKes: shipping, totalKes: subtotal - coupon.discountKes + shipping };
}
