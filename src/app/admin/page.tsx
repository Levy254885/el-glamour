'use client';
import { useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '@/components/Providers';
export default function Dashboard() {
  const { money } = useStore(); const [s, setS] = useState<any>(null);
  useEffect(() => { authHeader().then((h) => fetch('/api/admin/stats', { headers: h })).then((r) => r.json()).then(setS); }, []);
  if (!s) return <p>Loading…</p>;
  const max = Math.max(1, ...s.trend.map((t: any) => t.kes));
  const Card = ({ l, v }: { l: string; v: string | number }) => <div className="border bg-white p-4"><p className="label">{l}</p><p className="mt-1 text-2xl">{v}</p></div>;
  return (
    <div><h1 className="font-serif text-3xl">Dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><Card l="Revenue (paid)" v={money(s.revenueKes)} /><Card l="Orders" v={s.orders} /><Card l="Avg order value" v={money(s.aovKes)} /><Card l="Pending payment" v={s.pending} /><Card l="Awaiting procurement" v={s.awaitingProcurement} /><Card l="Low-stock SKUs" v={s.lowStock.length} /></div>
      <div className="mt-6 border bg-white p-4"><p className="label mb-3">Revenue — last 30 active days</p>
        {s.trend.length === 0 ? <p className="text-[13px] text-charcoal/60">No paid orders yet.</p> : <svg viewBox="0 0 300 80" className="w-full" role="img" aria-label="Revenue trend"><polyline fill="none" stroke="#C5A46D" strokeWidth="1.5" points={s.trend.map((t: any, i: number) => `${(i / Math.max(1, s.trend.length - 1)) * 296 + 2},${76 - (t.kes / max) * 70}`).join(' ')} /></svg>}</div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="border bg-white p-4"><p className="label mb-2">Recent orders</p>{s.recent.map((o: any) => <p key={o.id} className="flex justify-between text-[13px]"><a className="underline" href={`/admin/orders?open=${o.id}`}>{o.number}</a><span className="capitalize">{o.status.replace(/_/g, ' ')}</span></p>)}</div>
        <div className="border bg-white p-4"><p className="label mb-2">Best sellers</p>{s.best.map((b: any) => <p key={b.name} className="flex justify-between text-[13px]"><span>{b.name}</span><span>{b.qty}</span></p>)}{!s.best.length && <p className="text-[13px] text-charcoal/60">No sales yet.</p>}</div>
        <div className="border bg-white p-4"><p className="label mb-2">Low stock</p>{s.lowStock.map((l: any) => <p key={l.sku} className="flex justify-between text-[13px]"><span>{l.sku}</span><span>{l.available}</span></p>)}{!s.lowStock.length && <p className="text-[13px] text-charcoal/60">All good.</p>}</div></div></div>
  );
}
