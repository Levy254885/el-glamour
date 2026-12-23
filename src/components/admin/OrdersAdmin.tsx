'use client';
import { useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '../Providers';
const PROC = ['awaiting_sourcing', 'supplier_contacted', 'confirmed', 'purchased', 'in_transit', 'received', 'quality_check', 'ready_for_dispatch', 'cancelled'];
export default function OrdersAdmin() {
  const { money, toast } = useStore();
  const [orders, setOrders] = useState<any[]>([]); const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [open, setOpen] = useState<any>(null); const [proc, setProc] = useState<any[]>([]);
  const [sel, setSel] = useState<number[]>([]); const [track, setTrack] = useState(''); const [note, setNote] = useState('');
  const load = async () => { const r = await fetch('/api/admin/resource/orders', { headers: await authHeader() }); if (r.ok) { const l = (await r.json()).sort((a: any, b: any) => b.createdAt - a.createdAt); setOrders(l); const id = new URLSearchParams(window.location.search).get('open'); if (id && !open) openOrder(l.find((o: any) => o.id === id)); } };
  const loadProc = async (id: string) => { const r = await fetch('/api/admin/resource/procurement', { headers: await authHeader() }); if (r.ok) setProc((await r.json()).filter((p: any) => p.orderId === id)); };
  function openOrder(o: any) { if (!o) return; setOpen(o); setSel([]); loadProc(o.id); }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function act(body: object) {
    const r = await fetch(`/api/admin/orders/${open.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify(body) });
    const j = await r.json(); toast(r.ok ? (j.message ?? 'Updated') : (j.error ?? 'Failed'));
    if (r.ok) { const rr = await fetch('/api/admin/resource/orders', { headers: await authHeader() }); const l = await rr.json(); setOrders(l.sort((a: any, b: any) => b.createdAt - a.createdAt)); const fresh = l.find((o: any) => o.id === open.id); setOpen(fresh); loadProc(open.id); setNote(''); }
  }
  const list = orders.filter((o) => (!st || o.status === st) && (!q || `${o.number} ${o.email} ${o.name}`.toLowerCase().includes(q.toLowerCase())));
  if (open) return (
    <div className="max-w-4xl"><button className="underline text-[13px]" onClick={() => setOpen(null)}>← All orders</button><h1 className="mt-2 font-serif text-3xl">Order {open.number}</h1>
      <p className="text-[13px]">{open.name} · {open.email} · {open.phone}<br />{open.shippingAddress.address}, {open.shippingAddress.city}, {open.shippingAddress.country}</p>
      {open.needsReview && <p role="alert" className="mt-3 border border-[#b3261e] bg-white p-3 text-[13px] text-[#b3261e]">⚠ {open.needsReview}</p>}
      <p className="mt-2 text-[13px]">Status <b>{open.status}</b> · Payment <b>{open.paymentStatus}</b> · Total {money(open.totalKes)} (charged {open.chargeAmount} {open.chargeCurrency})</p>
      <table className="mt-5 w-full bg-white text-left text-[13px]"><tbody>{open.items.map((i: any) => { const p = proc.find((x) => x.itemIdx === i.idx); return (
        <tr key={i.idx} className="border-b align-top"><td className="p-2"><input type="checkbox" aria-label={`Select ${i.name}`} checked={sel.includes(i.idx)} onChange={(e) => setSel(e.target.checked ? [...sel, i.idx] : sel.filter((x) => x !== i.idx))} /></td>
          <td className="p-2">{i.name} × {i.qty}<br /><span className="text-charcoal/60">{i.color} · {i.size} · {i.sku}</span></td><td className="p-2">{i.fulfilment}<br /><b>{i.status}</b>{i.trackingNumber && <><br />{i.trackingNumber}</>}</td>
          <td className="p-2">{p && <div className="space-y-1"><select className="border text-xs" value={p.status} onChange={(e) => act({ type: 'procurement', procurementId: p.id, status: e.target.value, customerNote: p.customerNote, expectedArrival: p.expectedArrival ?? undefined, costKes: p.costKes ?? undefined, supplierId: p.supplierId ?? undefined })}>{PROC.map((s) => <option key={s}>{s}</option>)}</select>
            <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act({ type: 'procurement', procurementId: p.id, status: p.status, customerNote: String(f.get('n') ?? ''), expectedArrival: String(f.get('d') ?? '') || undefined, costKes: f.get('c') ? Number(f.get('c')) : undefined, supplierId: String(f.get('s') ?? '') || undefined }); }}>
              <input name="n" defaultValue={p.customerNote} placeholder="Customer note" className="border px-1 text-xs" /><input name="d" type="date" defaultValue={p.expectedArrival ?? ''} className="border px-1 text-xs" /><input name="c" type="number" defaultValue={p.costKes ?? ''} placeholder="Cost KES" className="w-20 border px-1 text-xs" /><input name="s" defaultValue={p.supplierId ?? ''} placeholder="Supplier id" className="w-24 border px-1 text-xs" /><button className="text-xs underline">Save</button></form></div>}</td></tr>); })}</tbody></table>
      <div className="mt-4 flex flex-wrap items-end gap-3"><input className="field w-56" placeholder="Tracking number" value={track} onChange={(e) => setTrack(e.target.value)} aria-label="Tracking number" />
        <button className="btn" disabled={!sel.length || track.length < 2} onClick={() => act({ type: 'ship', idxs: sel, trackingNumber: track })}>Ship selected (partial OK)</button>
        <button className="btn-outline" disabled={!sel.length} onClick={() => act({ type: 'deliver', idxs: sel })}>Mark delivered</button>
        {open.paymentStatus !== 'paid' && <button className="btn-outline" onClick={() => act({ type: 'reverify' })}>Re-check payment</button>}
        <button className="btn-outline" onClick={() => confirm('Cancel this order?') && act({ type: 'cancel' })}>Cancel order</button>
        <button className="btn-outline" onClick={() => confirm('Refund the full order via Paystack?') && act({ type: 'refund' })}>Refund in full</button></div>
      <h2 className="label mt-8 text-charcoal">Internal notes</h2>{(open.notes ?? []).map((n: any, i: number) => <p key={i} className="text-[13px]">{n.text} <span className="text-charcoal/50">— {n.by}</span></p>)}
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note) act({ type: 'note', text: note }); }}><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" /><button className="btn">Add</button></form></div>
  );
  return (
    <div><h1 className="font-serif text-3xl">Orders</h1><div className="mt-4 flex gap-3"><input className="field max-w-xs" placeholder="Search number, name, email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search orders" />
      <select className="field max-w-[200px]" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Filter by status"><option value="">All statuses</option>{['pending_payment', 'on_hold', 'paid', 'processing', 'sourcing', 'ready_for_dispatch', 'shipped', 'partially_shipped', 'delivered', 'cancelled', 'refunded'].map((s) => <option key={s}>{s}</option>)}</select></div>
      <table className="mt-4 w-full bg-white text-left text-[13px]"><thead><tr className="border-b"><th className="p-2 label">Order</th><th className="p-2 label">Customer</th><th className="p-2 label">Status</th><th className="p-2 label">Total</th></tr></thead><tbody>{list.map((o) => <tr key={o.id} className="cursor-pointer border-b hover:bg-ivory" onClick={() => openOrder(o)}><td className="p-2 underline">{o.number}</td><td className="p-2">{o.name}</td><td className="p-2">{o.status}</td><td className="p-2">{money(o.totalKes)}</td></tr>)}</tbody></table>{!list.length && <p className="mt-4 text-[13px] text-charcoal/60">No orders.</p>}</div>
  );
}
