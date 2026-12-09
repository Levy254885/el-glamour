'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '@/components/Providers';

const ACTIONS: [string, string, string, string][] = [
  ['Add a product', '/admin/products?new=1', 'products', 'Photos, sizes, stock and price'], ['See new orders', '/admin/orders', 'orders', 'Ship and track orders'],
  ['Edit homepage & menu', '/admin/site', 'content', 'Text, menu, footer, contact details'], ['Change banners', '/admin/banners', 'content', 'Homepage pictures'],
  ['Set delivery prices', '/admin/shipping_zones', 'settings', 'Countries and costs'], ['Update stock', '/admin/inventory', 'inventory', 'Add or remove quantities'],
];
export default function Dashboard() {
  const { money } = useStore(); const [s, setS] = useState<any>(null); const [me, setMe] = useState<any>(null);
  useEffect(() => { authHeader().then(async (h) => { const [a, b] = await Promise.all([fetch('/api/admin/stats', { headers: h }), fetch('/api/admin/me', { headers: h })]); setS(a.ok ? await a.json() : {}); setMe(b.ok ? await b.json() : null); }); }, []);
  if (!s || !me) return <p>Loading…</p>;
  const can = (p: string) => me.role === 'owner' || me.role === 'manager' || (me.permissions ?? []).includes(p);
  const Card = ({ l, v }: { l: string; v: string | number }) => <div className="border bg-white p-4"><p className="label">{l}</p><p className="mt-1 text-2xl">{v}</p></div>;
  const max = Math.max(1, ...(s.trend ?? []).map((t: any) => t.kes));
  return (
    <div><h1 className="font-serif text-3xl">Welcome{me.email ? `, ${me.email.split('@')[0]}` : ''}</h1><p className="mt-1 text-[13px] text-charcoal/60">What would you like to do?</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{ACTIONS.filter(([, , p]) => can(p)).map(([l, h, , d]) => <Link key={l} href={h} className="border bg-white p-4 hover:border-charcoal"><p className="font-semibold">{l}</p><p className="mt-1 text-[12px] text-charcoal/60">{d}</p></Link>)}</div>
      {!s.limited && s.orders !== undefined && <>
        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4"><Card l="Sales (paid)" v={money(s.revenueKes)} /><Card l="Orders" v={s.orders} /><Card l="Average order" v={money(s.aovKes)} /><Card l="Waiting for payment" v={s.pending} /><Card l="To source" v={s.awaitingProcurement} /><Card l="Low stock items" v={s.lowStock.length} /></div>
        <div className="mt-6 border bg-white p-4"><p className="label mb-3">Sales trend</p>{s.trend.length === 0 ? <p className="text-[13px] text-charcoal/60">No paid orders yet.</p> : <svg viewBox="0 0 300 80" className="w-full" role="img" aria-label="Sales trend"><polyline fill="none" stroke="#C5A46D" strokeWidth="1.5" points={s.trend.map((t: any, i: number) => `${(i / Math.max(1, s.trend.length - 1)) * 296 + 2},${76 - (t.kes / max) * 70}`).join(' ')} /></svg>}</div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="border bg-white p-4"><p className="label mb-2">Latest orders</p>{s.recent.map((o: any) => <p key={o.id} className="flex justify-between text-[13px]"><Link className="underline" href={`/admin/orders?open=${o.id}`}>{o.number}</Link><span className="capitalize">{o.status.replace(/_/g, ' ')}</span></p>)}{!s.recent.length && <p className="text-[13px] text-charcoal/60">No orders yet.</p>}</div>
          <div className="border bg-white p-4"><p className="label mb-2">Best sellers</p>{s.best.map((b: any) => <p key={b.name} className="flex justify-between text-[13px]"><span>{b.name}</span><span>{b.qty}</span></p>)}{!s.best.length && <p className="text-[13px] text-charcoal/60">No sales yet.</p>}</div>
          <div className="border bg-white p-4"><p className="label mb-2">Running low</p>{s.lowStock.map((l: any) => <p key={l.sku} className="flex justify-between text-[13px]"><span>{l.sku}</span><span>{l.available}</span></p>)}{!s.lowStock.length && <p className="text-[13px] text-charcoal/60">Nothing running low.</p>}</div></div></>}
    </div>
  );
}
