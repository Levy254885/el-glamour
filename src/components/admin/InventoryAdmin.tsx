'use client';
import { useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '../Providers';
export default function InventoryAdmin() {
  const { toast } = useStore(); const [rows, setRows] = useState<any[]>([]); const [sku, setSku] = useState(''); const [delta, setDelta] = useState(''); const [reason, setReason] = useState('');
  const load = async () => { const r = await fetch('/api/admin/resource/inventory', { headers: await authHeader() }); if (r.ok) setRows(await r.json()); };
  useEffect(() => { load(); }, []);
  async function adjust(s: string, d: number, why: string) {
    const r = await fetch('/api/admin/inventory', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ sku: s, delta: d, reason: why }) });
    const j = await r.json(); toast(r.ok ? 'Stock updated' : j.error); if (r.ok) { setDelta(''); setReason(''); load(); }
  }
  return (
    <div><h1 className="font-serif text-3xl">Inventory</h1><p className="mt-1 text-[13px] text-charcoal/60">Rows appear for each stocked variant once its product is saved. Available = on hand − reserved.</p>
      <form className="mt-6 flex max-w-3xl flex-wrap items-end gap-3 border bg-white p-4" onSubmit={(e) => { e.preventDefault(); adjust(sku, Number(delta), reason); }}>
        <label><span className="label">SKU</span><input list="skus" required className="field" value={sku} onChange={(e) => setSku(e.target.value)} /><datalist id="skus">{rows.map((r) => <option key={r.id} value={r.id} />)}</datalist></label>
        <label><span className="label">Change (+/−)</span><input required type="number" className="field w-28" value={delta} onChange={(e) => setDelta(e.target.value)} /></label>
        <label className="flex-1"><span className="label">Reason</span><input required minLength={2} className="field" value={reason} onChange={(e) => setReason(e.target.value)} /></label><button className="btn">Adjust</button></form>
      <table className="mt-6 w-full bg-white text-left text-[13px]"><thead><tr className="border-b"><th className="p-2 label">SKU</th><th className="p-2 label">On hand</th><th className="p-2 label">Reserved</th><th className="p-2 label">Available</th><th className="p-2 label">Low at</th></tr></thead><tbody>
        {rows.map((r) => { const a = r.onHand - r.reserved; return <tr key={r.id} className="border-b"><td className="p-2">{r.id}</td><td className="p-2">{r.onHand}</td><td className="p-2">{r.reserved}</td><td className={`p-2 ${a <= (r.lowStockThreshold ?? 2) ? 'font-semibold text-[#b3261e]' : ''}`}>{a}</td><td className="p-2">{r.lowStockThreshold ?? 2}</td></tr>; })}</tbody></table></div>
  );
}
