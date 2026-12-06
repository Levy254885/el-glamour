'use client';
import { useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '../Providers';
export default function CustomersAdmin() {
  const { money } = useStore(); const [rows, setRows] = useState<any[] | null>(null); const [q, setQ] = useState('');
  useEffect(() => { authHeader().then((h) => fetch('/api/admin/customers', { headers: h })).then((r) => r.json()).then((j) => setRows(Array.isArray(j) ? j : [])).catch(() => setRows([])); }, []);
  const list = (rows ?? []).filter((r) => `${r.email} ${r.name}`.toLowerCase().includes(q.toLowerCase()));
  const d = (n: number | null) => (n ? new Date(n).toLocaleDateString() : '—');
  return (
    <div><h1 className="font-serif text-3xl">Customers</h1><p className="mt-1 text-[13px] text-charcoal/60">Everyone who registered or ordered (guests included). Lifetime value counts paid, non-refunded orders.</p>
      <input className="field mt-4 max-w-xs" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" />
      {rows === null ? <p className="mt-4">Loading…</p> : <table className="mt-4 w-full bg-white text-left text-[13px]"><thead><tr className="border-b"><th className="p-2 label">Customer</th><th className="p-2 label">Account</th><th className="p-2 label">Orders</th><th className="p-2 label">Lifetime value</th><th className="p-2 label">Last order</th></tr></thead>
        <tbody>{list.map((r) => <tr key={r.email} className="border-b"><td className="p-2">{r.name || '—'}<br /><span className="text-charcoal/60">{r.email}</span></td><td className="p-2">{r.hasAccount ? 'Registered' : 'Guest'}</td><td className="p-2">{r.orders} ({r.paidOrders} paid)</td><td className="p-2">{money(r.lifetimeKes)}</td><td className="p-2">{d(r.lastOrderAt)}</td></tr>)}</tbody></table>}
      {rows && !list.length && <p className="mt-4 text-[13px] text-charcoal/60">No customers yet.</p>}</div>
  );
}
