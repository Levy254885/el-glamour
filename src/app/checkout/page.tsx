'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/components/Providers';
import { authHeader } from '@/lib/firebase-client';
import type { PricedLine, ShippingRate } from '@/lib/types';
const COUNTRIES: [string, string][] = [['KE', 'Kenya'], ['UG', 'Uganda'], ['TZ', 'Tanzania'], ['GB', 'United Kingdom'], ['US', 'United States'], ['DE', 'Germany'], ['FR', 'France'], ['IE', 'Ireland'], ['NL', 'Netherlands']];
interface Quote { lines: PricedLine[]; subtotal: number; discountKes: number; shippingKes: number; totalKes: number; options: (ShippingRate & { zone: string; demo?: boolean })[]; couponError?: string; currency: string }
export default function Checkout() {
  const { items, money, currency, user } = useStore();
  const [f, setF] = useState({ email: '', name: '', phone: '', country: 'KE', city: '', region: '', address: '', postal: '', notes: '' });
  const [rateId, setRateId] = useState(''); const [coupon, setCoupon] = useState(''); const [applied, setApplied] = useState('');
  const [q, setQ] = useState<Quote | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (user?.email && !f.email) setF((x) => ({ ...x, email: user.email!, name: user.displayName ?? x.name })); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!items.length) return;
    fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, country: f.country, coupon: applied || undefined, rateId, currency }) }).then((r) => r.json()).then((j: Quote) => { setQ(j); if (!j.options.find((o) => o.id === rateId)) setRateId(j.options[0]?.id ?? ''); });
  }, [items, f.country, applied, rateId, currency]);
  if (!items.length) return <div className="py-24 text-center"><p>Your bag is empty.</p><Link href="/shop" className="btn mt-4">Shop</Link></div>;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function pay(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ ...f, items, rateId, coupon: applied || undefined, currency }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setErr(j.error ?? 'Something went wrong'); return; }
    window.location.href = j.link;
  }
  const charge = q && currency !== 'KES' ? null : null; void charge;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-10">
      <h1 className="font-serif text-3xl">Checkout</h1>
      {!user && <p className="mt-2 text-[13px]">Checking out as a guest. <Link href="/login?next=/checkout" className="underline">Sign in</Link> to use your saved details.</p>}
      <form onSubmit={pay} className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <div className="space-y-6">
          <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="label mb-3 text-charcoal">Contact</legend>
            <label className="sm:col-span-2"><span className="label">Email*</span><input required type="email" className="field" value={f.email} onChange={set('email')} autoComplete="email" /></label>
            <label><span className="label">Full name*</span><input required minLength={2} className="field" value={f.name} onChange={set('name')} autoComplete="name" /></label>
            <label><span className="label">Phone*</span><input required type="tel" className="field" value={f.phone} onChange={set('phone')} autoComplete="tel" /></label></fieldset>
          <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="label mb-3 text-charcoal">Delivery address</legend>
            <label><span className="label">Country*</span><select className="field" value={f.country} onChange={set('country')}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
            <label><span className="label">City*</span><input required className="field" value={f.city} onChange={set('city')} /></label>
            <label><span className="label">{f.country === 'KE' ? 'County' : 'Region / state'}</span><input className="field" value={f.region} onChange={set('region')} /></label>
            <label><span className="label">Postal code</span><input className="field" value={f.postal} onChange={set('postal')} /></label>
            <label className="sm:col-span-2"><span className="label">Address*</span><input required minLength={4} className="field" value={f.address} onChange={set('address')} autoComplete="street-address" /></label>
            <label className="sm:col-span-2"><span className="label">Delivery instructions</span><textarea className="field" rows={2} value={f.notes} onChange={set('notes')} /></label></fieldset>
          <fieldset><legend className="label mb-3 text-charcoal">Delivery method</legend>
            {q && q.options.length === 0 && <p className="text-[13px] text-[#b3261e]">We don’t have a delivery option configured for this country yet. Please contact us.</p>}
            {q?.options.map((o) => <label key={o.id} className="flex items-center justify-between border-b py-3 text-[13px]"><span className="flex items-center gap-3"><input type="radio" name="rate" checked={rateId === o.id} onChange={() => setRateId(o.id)} /> {o.name}{o.minDays ? ` · ${o.minDays}–${o.maxDays} days (estimate)` : ''}{o.demo ? ' · demo rate' : ''}</span><span>{o.priceKes === 0 ? 'Free' : money(o.priceKes)}</span></label>)}</fieldset>
        </div>
        <aside className="h-fit bg-ivory p-6"><h2 className="label text-charcoal">Order summary</h2>
          <ul className="mt-4 space-y-2 text-[13px]">{q?.lines.map((l) => <li key={l.sku} className="flex justify-between"><span>{l.name} × {l.qty}<br /><span className="text-charcoal/60">{l.color} · {l.size}</span></span><span>{money(l.lineKes)}</span></li>)}</ul>
          <div className="mt-4 flex gap-2"><input className="field" placeholder="Discount code" value={coupon} onChange={(e) => setCoupon(e.target.value)} aria-label="Discount code" /><button type="button" className="btn-outline !px-4" onClick={() => setApplied(coupon.trim())}>Apply</button></div>
          {q?.couponError && <p className="mt-1 text-[12px] text-[#b3261e]" role="alert">{q.couponError}</p>}
          <dl className="mt-4 space-y-1 border-t pt-4 text-[13px]"><div className="flex justify-between"><dt>Subtotal</dt><dd>{q ? money(q.subtotal) : '—'}</dd></div>{!!q?.discountKes && <div className="flex justify-between"><dt>Discount</dt><dd>−{money(q.discountKes)}</dd></div>}<div className="flex justify-between"><dt>Delivery</dt><dd>{q?.options.length ? money(q.shippingKes) : '—'}</dd></div><div className="flex justify-between border-t pt-2 text-base font-semibold"><dt>Total</dt><dd>{q ? money(q.totalKes) : '—'}</dd></div></dl>
          <p className="mt-3 text-[11px] text-charcoal/60">Prices are held in KES and converted for display. The exact amount and currency charged are confirmed on the secure Paystack payment page. Visa and Mastercard cards and, in Kenya, M-PESA are supported where enabled on the store’s Paystack account.</p>
          {err && <p role="alert" className="mt-3 text-[13px] text-[#b3261e]">{err}</p>}
          <button disabled={busy || !rateId || q?.lines.some((l) => !l.available)} className="btn mt-4 w-full">{busy ? 'Redirecting…' : 'Pay securely'}</button></aside>
      </form>
    </div>
  );
}
