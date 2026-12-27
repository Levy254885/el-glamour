'use client';
import { useCallback, useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { uploadImage } from '@/lib/upload-client';
import { useStore } from '../Providers';
import ProductImage from '../ProductImage';

const SIZE_SETS: [string, string[]][] = [['Clothing sizes', ['XS', 'S', 'M', 'L', 'XL', 'XXL']], ['Numbers', ['6', '8', '10', '12', '14', '16']], ['Shoes', ['36', '37', '38', '39', '40', '41']], ['One size', ['One size']]];
const FALLBACK_CATS = ['dresses', 'tops', 'bottoms', 'skirts', 'trousers', 'outerwear', 'sets', 'accessories'];
interface Form { id?: string; name: string; description: string; price: string; compare: string; category: string; collections: string[]; images: string[]; sizes: string[]; colors: { name: string; hex: string }[]; fulfilment: 'stocked' | 'sourced'; minDays: string; maxDays: string; note: string; stock: Record<string, string>; published: boolean; featured: boolean; isNew: boolean; bestSeller: boolean }
const blank: Form = { name: '', description: '', price: '', compare: '', category: '', collections: [], images: [], sizes: [], colors: [{ name: '', hex: '#151515' }], fulfilment: 'stocked', minDays: '7', maxDays: '14', note: '', stock: {}, published: true, featured: false, isNew: true, bestSeller: false };

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return <section className="space-y-3 border bg-white p-5"><h2 className="font-serif text-xl"><span className="mr-2 text-gold">{n}.</span>{title}</h2>{hint && <p className="-mt-2 text-[12px] text-charcoal/60">{hint}</p>}{children}</section>;
}

export default function ProductsAdmin() {
  const { toast } = useStore();
  const [rows, setRows] = useState<any[] | null>(null); const [q, setQ] = useState('');
  const [f, setF] = useState<Form | null>(null); const [cats, setCats] = useState<string[]>(FALLBACK_CATS); const [cols, setCols] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false); const [uploading, setUploading] = useState(false); const [done, setDone] = useState<{ slug: string; live: boolean } | null>(null); const [customSize, setCustomSize] = useState('');

  const load = useCallback(async () => { const r = await fetch('/api/admin/products', { headers: await authHeader() }); setRows(r.ok ? await r.json() : []); }, []);
  useEffect(() => {
    load();
    (async () => {
      const h = await authHeader();
      const c = await fetch('/api/admin/resource/categories', { headers: h }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      if (c.length) setCats(c.map((x: any) => x.slug ?? x.id));
      const k = await fetch('/api/admin/resource/collections', { headers: h }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      setCols(k.map((x: any) => ({ id: x.id, name: x.name })));
    })();
    if (new URLSearchParams(window.location.search).get('new')) setF({ ...blank });
  }, [load]);

  async function edit(id: string) {
    const r = await fetch(`/api/admin/products?id=${encodeURIComponent(id)}`, { headers: await authHeader() }); if (!r.ok) { toast('Could not open that product'); return; }
    const { product: p, inventory } = await r.json(); const v: any[] = p.variants ?? [];
    const sizes = [...new Set(v.map((x) => x.size))] as string[]; const colors = [...new Map(v.map((x) => [x.color, x.colorHex ?? '#cccccc'])).entries()].map(([name, hex]) => ({ name: name as string, hex: hex as string }));
    const stock: Record<string, string> = {}; v.forEach((x) => { stock[`${x.color}|${x.size}`] = String(inventory[x.sku]?.onHand ?? 0); });
    setDone(null); setF({ id: p.id, name: p.name ?? '', description: p.description ?? '', price: String(p.price ?? ''), compare: p.compareAtPrice ? String(p.compareAtPrice) : '', category: p.category ?? '', collections: p.collections ?? [], images: p.images ?? [], sizes, colors, fulfilment: p.fulfilment ?? 'stocked', minDays: String(p.sourcing?.minDays ?? 7), maxDays: String(p.sourcing?.maxDays ?? 14), note: p.sourcing?.note ?? '', stock, published: p.status === 'active', featured: !!p.featured, isNew: !!p.isNew, bestSeller: !!p.bestSeller });
  }
  async function setStatus(id: string, status: string) { const r = await fetch('/api/admin/products', { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ id, status }) }); toast(r.ok ? 'Done' : 'Failed'); load(); }
  async function save() {
    if (!f) return;
    if (f.name.trim().length < 2) { toast('Please enter the product name'); return; }
    if (!Number(f.price)) { toast('Please enter the price'); return; }
    if (!f.sizes.length) { toast('Choose at least one size'); return; }
    if (f.colors.some((c) => !c.name.trim())) { toast('Give every colour a name'); return; }
    if (!f.images.length && !confirm('This product has no photos yet. Save anyway?')) return;
    const stock = f.colors.flatMap((c) => f.sizes.map((s) => ({ color: c.name.trim(), size: s, qty: Math.max(0, Math.floor(Number(f.stock[`${c.name}|${s}`] ?? 0)) || 0) })));
    setSaving(true);
    const r = await fetch('/api/admin/products', { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({
      id: f.id, name: f.name.trim(), description: f.description, price: Number(f.price), compareAtPrice: f.compare ? Number(f.compare) : null, category: f.category, collections: f.collections, images: f.images, sizes: f.sizes,
      colors: f.colors.map((c) => ({ name: c.name.trim(), hex: c.hex })), fulfilment: f.fulfilment, sourcing: f.fulfilment === 'sourced' ? { minDays: Number(f.minDays) || 0, maxDays: Number(f.maxDays) || 0, note: f.note || undefined } : undefined,
      stock, published: f.published, featured: f.featured, isNew: f.isNew, bestSeller: f.bestSeller }) });
    const j = await r.json().catch(() => ({})); setSaving(false);
    if (!r.ok) { toast(j.error ?? 'Could not save'); return; }
    setDone({ slug: j.slug, live: j.live }); setF(null); load();
  }
  async function addPhotos(files: FileList | null) {
    if (!files || !f) return; setUploading(true);
    try { const ids: string[] = []; for (const file of Array.from(files)) ids.push(await uploadImage(file, 'products')); setF((x) => (x ? { ...x, images: [...x.images, ...ids] } : x)); toast('Photos added'); }
    catch (e) { toast((e as Error).message); } finally { setUploading(false); }
  }

  if (f) {
    const set = (p: Partial<Form>) => setF({ ...f, ...p });
    const toggleSize = (s: string) => set({ sizes: f.sizes.includes(s) ? f.sizes.filter((x) => x !== s) : [...f.sizes, s] });
    return (
      <div className="max-w-3xl space-y-5">
        <button className="text-[13px] underline" onClick={() => setF(null)}>← Back to products</button>
        <h1 className="font-serif text-3xl">{f.id ? 'Edit product' : 'Add a product'}</h1>
        <Section n={1} title="The basics">
          <label className="block"><span className="label">Product name*</span><input className="field" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Satin slip dress" /></label>
          <label className="block"><span className="label">Description</span><textarea rows={4} className="field" value={f.description} onChange={(e) => set({ description: e.target.value })} /></label>
          <div className="grid gap-4 md:grid-cols-2">
            <label><span className="label">Price (KES)*</span><input inputMode="numeric" className="field" value={f.price} onChange={(e) => set({ price: e.target.value.replace(/[^0-9]/g, '') })} /></label>
            <label><span className="label">Old price (KES) — only if on sale</span><input inputMode="numeric" className="field" value={f.compare} onChange={(e) => set({ compare: e.target.value.replace(/[^0-9]/g, '') })} /></label>
            <label><span className="label">Category</span><select className="field" value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="">Choose…</option>{cats.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}</select></label>
          </div>
          {cols.length > 0 && <div><span className="label">Collections</span><div className="mt-1 flex flex-wrap gap-4">{cols.map((c) => <label key={c.id} className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.collections.includes(c.id)} onChange={(e) => set({ collections: e.target.checked ? [...f.collections, c.id] : f.collections.filter((x) => x !== c.id) })} />{c.name}</label>)}</div></div>}
        </Section>
        <Section n={2} title="Photos" hint="The first photo is the main one. You can add several at once.">
          <div className="flex flex-wrap gap-3">{f.images.map((im, i) => <div key={im} className="w-24 text-center text-[11px]"><div className="relative aspect-[4/5] bg-ivory"><ProductImage src={im} alt={`Photo ${i + 1}`} sizes="96px" /></div>
            <div className="mt-1 flex justify-center gap-2">{i > 0 && <button className="underline" onClick={() => set({ images: [im, ...f.images.filter((x) => x !== im)] })}>Make main</button>}<button className="text-[#b3261e] underline" onClick={() => set({ images: f.images.filter((x) => x !== im) })}>Remove</button></div></div>)}</div>
          <input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => addPhotos(e.target.files)} className="text-[13px]" />{uploading && <p className="text-[12px]">Uploading…</p>}
        </Section>
        <Section n={3} title="Sizes and colours">
          <div><span className="label">Sizes* — tap to choose</span>{SIZE_SETS.map(([t, list]) => <div key={t} className="mt-2 flex flex-wrap items-center gap-2"><span className="w-28 text-[12px] text-charcoal/60">{t}</span>{list.map((s) => <button key={s} type="button" onClick={() => toggleSize(s)} className={`border px-3 py-1.5 text-[12px] ${f.sizes.includes(s) ? 'border-charcoal bg-charcoal text-white' : ''}`}>{s}</button>)}</div>)}
            <div className="mt-2 flex items-center gap-2"><input className="field max-w-[160px]" placeholder="Other size" value={customSize} onChange={(e) => setCustomSize(e.target.value)} /><button type="button" className="btn-outline !px-4 !py-2" onClick={() => { const s = customSize.trim(); if (s && !f.sizes.includes(s)) set({ sizes: [...f.sizes, s] }); setCustomSize(''); }}>Add</button></div>
            {f.sizes.length > 0 && <p className="mt-2 text-[12px]">Chosen: {f.sizes.join(', ')}</p>}</div>
          <div><span className="label">Colours*</span>{f.colors.map((c, i) => <div key={i} className="mt-2 flex items-center gap-3"><input type="color" aria-label="Pick colour" value={c.hex} onChange={(e) => set({ colors: f.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)) })} className="h-9 w-12 border" /><input className="field max-w-[220px]" placeholder="Colour name, e.g. Black" value={c.name} onChange={(e) => set({ colors: f.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />{f.colors.length > 1 && <button className="text-[12px] text-[#b3261e] underline" onClick={() => set({ colors: f.colors.filter((_, j) => j !== i) })}>Remove</button>}</div>)}
            <button type="button" className="mt-2 text-[13px] underline" onClick={() => set({ colors: [...f.colors, { name: '', hex: '#cccccc' }] })}>+ Add another colour</button></div>
        </Section>
        <Section n={4} title="Do you have it in stock?">
          <div className="flex flex-wrap gap-4 text-[13px]">
            <label className="flex items-center gap-2"><input type="radio" checked={f.fulfilment === 'stocked'} onChange={() => set({ fulfilment: 'stocked' })} />Yes — I have it (enter how many)</label>
            <label className="flex items-center gap-2"><input type="radio" checked={f.fulfilment === 'sourced'} onChange={() => set({ fulfilment: 'sourced' })} />No — I get it after the customer orders</label></div>
          {f.fulfilment === 'stocked' ? (
            <div className="overflow-x-auto"><p className="mb-2 text-[12px] text-charcoal/60">How many do you have of each? Customers can only buy what is listed here — 0 means sold out.</p>
              {f.sizes.length === 0 ? <p className="text-[12px]">Choose sizes above first.</p> : <table className="text-[13px]"><thead><tr><th className="p-1 text-left label">Colour</th>{f.sizes.map((s) => <th key={s} className="p-1 label">{s}</th>)}</tr></thead><tbody>{f.colors.map((c) => <tr key={c.name + c.hex}><td className="p-1">{c.name || '—'}</td>{f.sizes.map((s) => <td key={s} className="p-1"><input inputMode="numeric" className="w-16 border px-2 py-1 text-center" value={f.stock[`${c.name}|${s}`] ?? '0'} onChange={(e) => set({ stock: { ...f.stock, [`${c.name}|${s}`]: e.target.value.replace(/[^0-9]/g, '') } })} /></td>)}</tr>)}</tbody></table>}</div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3"><label><span className="label">Usual wait: from (days)</span><input inputMode="numeric" className="field" value={f.minDays} onChange={(e) => set({ minDays: e.target.value.replace(/[^0-9]/g, '') })} /></label><label><span className="label">to (days)</span><input inputMode="numeric" className="field" value={f.maxDays} onChange={(e) => set({ maxDays: e.target.value.replace(/[^0-9]/g, '') })} /></label><label className="md:col-span-3"><span className="label">Note for customers (optional)</span><input className="field" value={f.note} onChange={(e) => set({ note: e.target.value })} /></label></div>)}
        </Section>
        <Section n={5} title="Show it on the website?">
          <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={f.published} onChange={(e) => set({ published: e.target.checked })} /><b>Yes, show this product on my website</b></label>
          <p className="text-[12px] text-charcoal/60">Untick to keep it hidden while you finish. You can change this any time.</p>
          <div className="flex flex-wrap gap-4 text-[13px]"><label className="flex items-center gap-2"><input type="checkbox" checked={f.isNew} onChange={(e) => set({ isNew: e.target.checked })} />Mark as “New in”</label><label className="flex items-center gap-2"><input type="checkbox" checked={f.bestSeller} onChange={(e) => set({ bestSeller: e.target.checked })} />Best seller</label><label className="flex items-center gap-2"><input type="checkbox" checked={f.featured} onChange={(e) => set({ featured: e.target.checked })} />Feature on homepage</label></div>
        </Section>
        <div className="flex gap-3"><button className="btn" disabled={saving || uploading} onClick={save}>{saving ? 'Saving…' : 'Save product'}</button><button className="btn-outline" onClick={() => setF(null)}>Cancel</button></div>
      </div>
    );
  }
  const list = (rows ?? []).filter((r) => `${r.name} ${r.category}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-serif text-3xl">Products</h1><button className="btn" onClick={() => { setDone(null); setF({ ...blank }); }}>+ Add a product</button></div>
      {done && <div role="status" className="mt-4 border border-gold bg-white p-4 text-[13px]"><b>Saved.</b> {done.live ? <>It is now live: <a className="underline" target="_blank" href={`/product/${done.slug}`}>view it on your website</a>.</> : 'It is hidden from the website until you switch it on (use “Show”).'}</div>}
      <input className="field mt-4 max-w-xs" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
      {rows === null ? <p className="mt-4">Loading…</p> : list.length === 0 ? <p className="mt-6 text-[13px] text-charcoal/60">No products yet. Click “Add a product” to start. (Until you add your own, the website shows sample demo products.)</p> : (
        <ul className="mt-4 divide-y border bg-white">{list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-4 p-3 text-[13px]">
            <div className="relative h-16 w-12 shrink-0 bg-ivory"><ProductImage src={r.image ?? undefined} alt={r.name} sizes="48px" /></div>
            <div className="min-w-[160px] flex-1"><b>{r.name}</b><br /><span className="text-charcoal/60">KES {Number(r.price).toLocaleString()} · {r.category || 'no category'}</span></div>
            <div className="w-40">{r.status === 'active' ? <span className="text-green-700">● Live on website</span> : <span className="text-charcoal/50">● Hidden</span>}<br />{r.fulfilment === 'sourced' ? <span className="text-charcoal/60">Made to order</span> : r.stock === 0 ? <span className="text-[#b3261e]">Out of stock</span> : <span className="text-charcoal/60">{r.stock} in stock</span>}</div>
            <div className="flex gap-3 text-[12px] underline"><button onClick={() => edit(r.id)}>Edit</button><button onClick={() => setStatus(r.id, r.status === 'active' ? 'draft' : 'active')}>{r.status === 'active' ? 'Hide' : 'Show'}</button><button className="text-[#b3261e]" onClick={() => confirm(`Delete “${r.name}”? Past orders are not affected.`) && setStatus(r.id, 'archived')}>Delete</button></div>
          </li>))}</ul>)}
    </div>
  );
}
