'use client';
import { useCallback, useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '../Providers';
interface Rate { name: string; price: string; freeOver: string; minDays: string; maxDays: string }
interface Zone { id?: string; name: string; countries: string; rates: Rate[] }
const blankRate: Rate = { name: 'Standard delivery', price: '', freeOver: '', minDays: '', maxDays: '' };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export default function ShippingAdmin() {
  const { toast } = useStore(); const [rows, setRows] = useState<any[] | null>(null); const [z, setZ] = useState<Zone | null>(null);
  const load = useCallback(async () => { const r = await fetch('/api/admin/resource/shipping_zones', { headers: await authHeader() }); setRows(r.ok ? await r.json() : []); }, []);
  useEffect(() => { load(); }, [load]);
  async function save() {
    if (!z) return; const countries = z.countries.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean);
    if (!z.name.trim() || !countries.length) { toast('Enter a name and at least one country code'); return; }
    if (countries.some((c) => c !== '*' && !/^[A-Z]{2}$/.test(c))) { toast('Use 2-letter country codes, e.g. KE, UG, GB (or * for everywhere else)'); return; }
    const rates = z.rates.filter((r) => r.name.trim()).map((r, i) => ({ id: `${slug(r.name) || 'rate'}-${i + 1}`, name: r.name.trim(), priceKes: Number(r.price) || 0, ...(r.freeOver ? { freeOverKes: Number(r.freeOver) } : {}), ...(r.minDays ? { minDays: Number(r.minDays) } : {}), ...(r.maxDays ? { maxDays: Number(r.maxDays) } : {}) }));
    if (!rates.length) { toast('Add at least one delivery option'); return; }
    const id = z.id ?? (slug(z.name) || 'zone');
    const r = await fetch('/api/admin/resource/shipping_zones', { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ id, data: { name: z.name.trim(), countries, rates } }) });
    if (r.ok) { toast('Saved'); setZ(null); load(); } else toast((await r.json().catch(() => ({}))).error ?? 'Failed');
  }
  if (z) {
    const setRate = (i: number, p: Partial<Rate>) => setZ({ ...z, rates: z.rates.map((r, j) => (j === i ? { ...r, ...p } : r)) });
    return (
      <div className="max-w-2xl space-y-4"><button className="text-[13px] underline" onClick={() => setZ(null)}>← Back</button><h1 className="font-serif text-3xl">{z.id ? 'Edit delivery area' : 'Add a delivery area'}</h1>
        <div className="space-y-4 border bg-white p-5">
          <label className="block"><span className="label">Area name</span><input className="field" value={z.name} onChange={(e) => setZ({ ...z, name: e.target.value })} placeholder="e.g. Kenya, East Africa, United Kingdom" /></label>
          <label className="block"><span className="label">Countries (2-letter codes, separated by commas)</span><input className="field" value={z.countries} onChange={(e) => setZ({ ...z, countries: e.target.value })} placeholder="KE   or   UG, TZ   or   *  (everywhere else)" /></label>
          <p className="label">Delivery options & prices (KES)</p>
          {z.rates.map((r, i) => <div key={i} className="grid gap-2 border-b pb-3 md:grid-cols-5">
            <input className="field md:col-span-2" placeholder="Name" value={r.name} onChange={(e) => setRate(i, { name: e.target.value })} aria-label="Option name" />
            <input className="field" inputMode="numeric" placeholder="Price" value={r.price} onChange={(e) => setRate(i, { price: e.target.value.replace(/[^0-9]/g, '') })} aria-label="Price in KES" />
            <input className="field" inputMode="numeric" placeholder="Free over" value={r.freeOver} onChange={(e) => setRate(i, { freeOver: e.target.value.replace(/[^0-9]/g, '') })} aria-label="Free delivery above this amount" />
            <div className="flex items-center gap-1"><input className="field" inputMode="numeric" placeholder="Days from" value={r.minDays} onChange={(e) => setRate(i, { minDays: e.target.value.replace(/[^0-9]/g, '') })} aria-label="Minimum days" /><input className="field" inputMode="numeric" placeholder="to" value={r.maxDays} onChange={(e) => setRate(i, { maxDays: e.target.value.replace(/[^0-9]/g, '') })} aria-label="Maximum days" />{z.rates.length > 1 && <button aria-label="Remove option" className="px-1 text-[#b3261e]" onClick={() => setZ({ ...z, rates: z.rates.filter((_, j) => j !== i) })}>✕</button>}</div></div>)}
          <button className="text-[13px] underline" onClick={() => setZ({ ...z, rates: [...z.rates, { ...blankRate, name: '' }] })}>+ Add another option</button>
          <p className="text-[12px] text-charcoal/60">Price 0 = free delivery. “Free over” makes delivery free once the order reaches that amount. Days are estimates shown to customers.</p></div>
        <div className="flex gap-3"><button className="btn" onClick={save}>Save</button><button className="btn-outline" onClick={() => setZ(null)}>Cancel</button></div></div>
    );
  }
  return (
    <div><div className="flex items-center justify-between"><h1 className="font-serif text-3xl">Delivery</h1><button className="btn" onClick={() => setZ({ name: '', countries: '', rates: [{ ...blankRate }] })}>+ Add a delivery area</button></div>
      <p className="mt-1 text-[13px] text-charcoal/60">Customers only see delivery options for the country they enter at checkout. If a country isn’t covered by any area, they can’t check out — add an area with * to cover everywhere else.</p>
      {rows === null ? <p className="mt-4">Loading…</p> : rows.length === 0 ? <p className="mt-4 text-[13px]">No delivery areas yet (the site shows a demo Kenya rate until you add one).</p> :
        <ul className="mt-4 divide-y border bg-white">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-[13px]"><div><b>{r.name}</b> <span className="text-charcoal/60">({(r.countries ?? []).join(', ')})</span><br />{(r.rates ?? []).map((x: any) => `${x.name}: ${x.priceKes === 0 ? 'Free' : 'KES ' + x.priceKes}`).join(' · ')}</div>
          <div className="flex gap-3 text-[12px] underline"><button onClick={() => setZ({ id: r.id, name: r.name, countries: (r.countries ?? []).join(', '), rates: (r.rates ?? []).map((x: any) => ({ name: x.name, price: String(x.priceKes ?? 0), freeOver: x.freeOverKes != null ? String(x.freeOverKes) : '', minDays: x.minDays != null ? String(x.minDays) : '', maxDays: x.maxDays != null ? String(x.maxDays) : '' })) })}>Edit</button><button className="text-[#b3261e]" onClick={async () => { if (!confirm('Delete this delivery area?')) return; await fetch(`/api/admin/resource/shipping_zones?id=${encodeURIComponent(r.id)}`, { method: 'DELETE', headers: await authHeader() }); load(); }}>Delete</button></div></li>)}</ul>}
    </div>
  );
}
