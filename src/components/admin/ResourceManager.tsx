'use client';
import { useCallback, useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { RESOURCES, type Field } from '@/lib/admin-config';
import { useStore } from '../Providers';
import ProductImage from '../ProductImage';

async function upload(file: File, kind: string): Promise<string> {
  const s = await fetch('/api/cloudinary/sign', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ kind }) }).then((r) => r.json());
  if (!s.signature) throw new Error(s.error ?? 'Upload not available');
  if (file.size > 10 * 1024 * 1024) throw new Error('Max 10 MB');
  const fd = new FormData(); fd.append('file', file); fd.append('api_key', s.apiKey); fd.append('timestamp', String(s.timestamp)); fd.append('signature', s.signature); fd.append('folder', s.folder); fd.append('allowed_formats', s.allowed_formats);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${s.cloud}/image/upload`, { method: 'POST', body: fd }).then((x) => x.json());
  if (!r.public_id) throw new Error(r.error?.message ?? 'Upload failed'); return r.public_id as string;
}

export default function ResourceManager({ name }: { name: string }) {
  const def = RESOURCES[name]; const { toast } = useStore();
  const [rows, setRows] = useState<any[] | null>(null); const [edit, setEdit] = useState<{ id: string; data: Record<string, any>; isNew: boolean } | null>(null);
  const load = useCallback(async () => { const r = await fetch(`/api/admin/resource/${name}`, { headers: await authHeader() }); if (r.ok) setRows(await r.json()); else { const j = await r.json().catch(() => null); setRows([]); toast(`Could not load (${r.status}): ${j?.error ?? 'server error'}`); } }, [name, toast]);
  useEffect(() => { setRows(null); setEdit(null); load(); }, [load]);
  if (!def) return <p>Unknown module.</p>;
  const show = (v: any) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v).slice(0, 60) : name !== '' && typeof v === 'number' && v > 1e12 ? new Date(v).toLocaleString() : String(v));
  async function save() {
    if (!edit) return; let id = edit.id; const d = { ...edit.data };
    if (def.idFrom) id = String(d[def.idFrom] ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '-'); if (name === 'coupons') { id = id.toUpperCase(); d.code = id; d.used = d.used ?? 0; }
    if (name === 'store_settings') id = 'main';
    if (!id) id = crypto.randomUUID().slice(0, 12);
    if (name === 'store_settings') { Object.assign(d, d.data ?? {}); delete d.data; }
    const r = await fetch(`/api/admin/resource/${name}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ id, data: d }) });
    if (r.ok) { toast('Saved'); setEdit(null); load(); } else { const j = await r.json().catch(() => null); toast(`Could not save (${r.status}): ${j?.error ?? 'server error — see the Vercel logs'}`); }
  }
  async function del(id: string) { if (!confirm(name === 'products' ? 'Archive this product?' : 'Delete this record?')) return; const r = await fetch(`/api/admin/resource/${name}?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: await authHeader() }); if (r.ok) toast('Done'); else { const j = await r.json().catch(() => null); toast(`Failed (${r.status}): ${j?.error ?? 'server error'}`); } load(); }
  function renderInput(f: Field) {
    const v = edit!.data[f.key]; const set = (x: any) => setEdit({ ...edit!, data: { ...edit!.data, [f.key]: x } });
    switch (f.type) {
      case 'textarea': return <textarea rows={3} className="field" value={v ?? ''} onChange={(e) => set(e.target.value)} />;
      case 'number': return <input type="number" className="field" value={v ?? ''} onChange={(e) => set(e.target.value === '' ? undefined : Number(e.target.value))} />;
      case 'bool': return <input type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} />;
      case 'select': return <select className="field" value={v ?? ''} onChange={(e) => set(e.target.value)}><option value="">—</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>;
      case 'list': return <input className="field" value={Array.isArray(v) ? v.join(', ') : ''} onChange={(e) => set(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />;
      case 'json': return <textarea rows={6} className="field font-mono text-xs" defaultValue={v ? JSON.stringify(v, null, 2) : ''} onBlur={(e) => { try { set(e.target.value.trim() ? JSON.parse(e.target.value) : undefined); } catch { toast('Invalid JSON'); } }} />;
      case 'image': case 'images': {
        const arr: string[] = f.type === 'images' ? v ?? [] : v ? [v] : [];
        return <div><div className="flex flex-wrap gap-3 text-[11px]">{arr.map((a) => <div key={a} className="w-24 text-center"><div className="relative aspect-[4/5] bg-ivory"><ProductImage src={a} alt="Uploaded picture" sizes="96px" /></div><button type="button" className="mt-1 text-[#b3261e] underline" onClick={() => set(f.type === 'images' ? arr.filter((x) => x !== a) : undefined)}>Remove</button></div>)}</div>
          <input type="file" accept="image/*" className="mt-2 text-xs" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { const id = await upload(file, def.uploadKind ?? 'brand'); set(f.type === 'images' ? [...arr, id] : id); toast('Uploaded'); } catch (x) { toast((x as Error).message); } }} /></div>;
      }
      default: return <input className="field" value={v ?? ''} onChange={(e) => set(e.target.value)} />;
    }
  }
  return (
    <div><div className="flex items-center justify-between"><h1 className="font-serif text-3xl">{def.label}</h1>{!def.readOnly && !edit && <button className="btn" onClick={() => setEdit({ id: '', data: name === 'products' ? { status: 'draft', fulfilment: 'stocked' } : {}, isNew: true })}>Add new</button>}</div>
      {edit ? <div className="mt-6 max-w-2xl space-y-4 border bg-white p-5">{def.fields.map((f) => <label key={f.key} className="block"><span className="label">{f.label}{f.required && '*'}</span>{f.hint && <span className="ml-2 text-[11px] text-charcoal/50">{f.hint}</span>}{renderInput(f)}</label>)}
        <div className="flex gap-3"><button className="btn" onClick={save}>Save</button><button className="btn-outline" onClick={() => setEdit(null)}>Cancel</button></div></div>
        : rows === null ? <p className="mt-6">Loading…</p> : rows.length === 0 ? <p className="mt-6 text-[13px] text-charcoal/60">Nothing here yet.</p> :
          <table className="mt-6 w-full bg-white text-left text-[13px]"><thead><tr className="border-b">{def.columns.map((c) => <th key={c} className="p-2 label">{c}</th>)}<th /></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-b">{def.columns.map((c) => <td key={c} className="p-2">{c === 'id' ? r.id : show(r[c])}</td>)}<td className="p-2 text-right">{!def.readOnly && <><button className="underline" onClick={() => setEdit({ id: r.id, isNew: false, data: name === 'store_settings' ? { data: Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id')) } : { ...r } })}>Edit</button><button className="ml-3 text-[#b3261e] underline" onClick={() => del(r.id)}>{name === 'products' ? 'Archive' : 'Delete'}</button></>}</td></tr>)}</tbody></table>}
    </div>
  );
}
