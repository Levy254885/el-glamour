'use client';
import { useCallback, useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '../Providers';

const PERMS: [string, string][] = [
  ['products', 'Products & categories'], ['orders', 'Orders & payments'], ['inventory', 'Inventory & stock'], ['procurement', 'Procurement & suppliers'],
  ['content', 'Website content (homepage, pages, banners, collections, reviews)'], ['settings', 'Shipping & discount codes'], ['customers', 'Customers, newsletter & messages'],
];
const PRESETS: [string, string[]][] = [['Product editor', ['products']], ['Order & stock handler', ['orders', 'inventory', 'procurement']], ['Content editor', ['content']]];
function genPw() { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'; const a = new Uint32Array(14); crypto.getRandomValues(a); return Array.from(a, (n) => c[n % c.length]).join(''); }

function PermBoxes({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2 pb-1">{PRESETS.map(([l, p]) => <button key={l} type="button" className="border px-2 py-1 text-[11px] hover:bg-ivory" onClick={() => onChange(p)}>{l}</button>)}</div>
      {PERMS.map(([k, l]) => <label key={k} className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-1" checked={value.includes(k)} onChange={(e) => onChange(e.target.checked ? [...value, k] : value.filter((x) => x !== k))} />{l}</label>)}
    </div>
  );
}

export default function StaffAdmin() {
  const { toast } = useStore();
  const [rows, setRows] = useState<any[] | null>(null);
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'staff', permissions: ['products'] as string[] });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [editing, setEditing] = useState<{ uid: string; role: string; permissions: string[] } | null>(null);
  const load = useCallback(async () => { const r = await fetch('/api/admin/staff', { headers: await authHeader() }); setRows(r.ok ? await r.json() : []); }, []);
  useEffect(() => { load(); }, [load]);
  const call = async (method: string, body?: object, qs = '') => { const r = await fetch(`/api/admin/staff${qs}`, { method, headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) toast(j.error ?? 'Failed'); return r.ok; };
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (f.role === 'staff' && f.permissions.length === 0) { toast('Choose at least one permission'); return; }
    if (await call('POST', f)) { setCreated({ email: f.email, password: f.password }); setF({ name: '', email: '', password: '', role: 'staff', permissions: ['products'] }); load(); }
  }
  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-3xl">Staff & access</h1>
      <p className="mt-1 text-[13px] text-charcoal/60">Create logins for your team. They sign in at <b>/admin</b> with the email and password you set, and only see the areas you allow. Passwords are never stored by the store; share them privately.</p>
      {created && <div className="mt-4 border border-gold bg-white p-4 text-[13px]" role="status"><b>Account created.</b> Share these details privately (the password cannot be shown again):<br />Email: {created.email}<br />Password: <code>{created.password}</code><br /><button className="mt-2 underline" onClick={() => setCreated(null)}>Hide</button></div>}
      <form onSubmit={create} className="mt-6 space-y-4 border bg-white p-5">
        <h2 className="label text-charcoal">Add a team member</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <label><span className="label">Name</span><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label><span className="label">Email*</span><input required type="email" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="md:col-span-2"><span className="label">Password* (min 8 characters)</span><div className="flex gap-2"><input required minLength={8} type="text" className="field" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /><button type="button" className="btn-outline !px-4" onClick={() => setF({ ...f, password: genPw() })}>Generate</button></div></label>
          <label><span className="label">Role</span><select className="field" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="staff">Staff (only the permissions ticked below)</option><option value="manager">Manager (everything except staff management)</option></select></label>
        </div>
        {f.role === 'staff' && <PermBoxes value={f.permissions} onChange={(v) => setF({ ...f, permissions: v })} />}
        <button className="btn">Create account</button>
      </form>
      <h2 className="label mt-8 text-charcoal">Team</h2>
      {rows === null ? <p className="mt-2">Loading…</p> : (
        <ul className="mt-2 divide-y border bg-white">{rows.map((r) => (
          <li key={r.id} className="p-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{r.name || r.email}</b> <span className="text-charcoal/60">{r.email}</span><br /><span className="capitalize">{r.role}</span>{r.role === 'staff' && ` · ${(r.permissions ?? []).join(', ') || 'no permissions'}`}{r.active === false && <span className="ml-2 text-[#b3261e]">Deactivated</span>}</div>
              {r.role !== 'owner' && (
                <div className="flex flex-wrap gap-3 text-[12px] underline">
                  <button onClick={() => setEditing({ uid: r.id, role: r.role, permissions: r.permissions ?? [] })}>Edit access</button>
                  <button onClick={async () => { if (await call('PATCH', { uid: r.id, active: r.active === false })) { toast('Updated'); load(); } }}>{r.active === false ? 'Reactivate' : 'Deactivate'}</button>
                  <button onClick={async () => { const p = prompt('New password (min 8 characters). Share it privately with the user.'); if (p && p.length >= 8 && (await call('PATCH', { uid: r.id, newPassword: p }))) toast('Password changed'); }}>Reset password</button>
                  <button className="text-[#b3261e]" onClick={async () => { if (confirm(`Remove ${r.email}? Their login will be deleted.`) && (await call('DELETE', undefined, `?uid=${r.id}`))) { toast('Removed'); load(); } }}>Remove</button>
                </div>)}
            </div>
            {editing && editing.uid === r.id && <div className="mt-3 space-y-3 border-t pt-3">
              <label><span className="label">Role</span><select className="field max-w-xs" value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}><option value="staff">Staff</option><option value="manager">Manager</option></select></label>
              {editing.role === 'staff' && <PermBoxes value={editing.permissions} onChange={(v) => setEditing({ ...editing, permissions: v })} />}
              <div className="flex gap-3"><button className="btn" onClick={async () => { if (await call('PATCH', { uid: editing.uid, role: editing.role, permissions: editing.role === 'manager' ? [] : editing.permissions })) { toast('Saved'); setEditing(null); load(); } }}>Save</button><button className="btn-outline" onClick={() => setEditing(null)}>Cancel</button></div></div>}
          </li>))}</ul>)}
      <p className="mt-4 text-[12px] text-charcoal/60">Team members can also use “Forgot password?” on the sign-in page to set their own password by email.</p>
    </div>
  );
}
