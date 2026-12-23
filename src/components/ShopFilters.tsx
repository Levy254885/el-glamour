'use client';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useState } from 'react';
export default function ShopFilters({ categories, sizes, colors, fixed = {} }: { categories: { slug: string; name: string }[]; sizes: string[]; colors: string[]; fixed?: Record<string, string> }) {
  const r = useRouter(); const sp = useSearchParams(); const path = usePathname(); const [open, setOpen] = useState(false);
  const set = (k: string, v: string) => { const u = new URLSearchParams(sp.toString()); if (v) u.set(k, v); else u.delete(k); u.delete('page'); r.push(`${path}?${u}`); };
  const sel = (k: string) => sp.get(k) ?? fixed[k] ?? '';
  const Sel = ({ k, label, opts }: { k: string; label: string; opts: [string, string][] }) => (
    <label className="block"><span className="label">{label}</span><select className="field mt-1" value={sel(k)} onChange={(e) => set(k, e.target.value)}><option value="">All</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  return (
    <aside aria-label="Filters">
      <button className="btn-outline mb-4 w-full md:hidden" onClick={() => setOpen(!open)} aria-expanded={open}>Filter &amp; sort</button>
      <div className={`${open ? 'block' : 'hidden'} space-y-5 md:block`}>
        <label className="block"><span className="label">Sort by</span><select className="field mt-1" value={sel('sort')} onChange={(e) => set('sort', e.target.value)}>
          <option value="">Recommended</option><option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="best">Best selling</option></select></label>
        {!fixed.category && <Sel k="category" label="Category" opts={categories.map((c) => [c.slug, c.name])} />}
        <Sel k="size" label="Size" opts={sizes.map((s) => [s, s])} /><Sel k="color" label="Colour" opts={colors.map((c) => [c, c])} />
        <Sel k="avail" label="Availability" opts={[['stocked', 'In stock'], ['sourced', 'Sourced to order']]} />
        <div><span className="label">Price (KES)</span><div className="flex gap-2"><input className="field" inputMode="numeric" placeholder="Min" defaultValue={sp.get('min') ?? ''} onBlur={(e) => set('min', e.target.value)} aria-label="Minimum price in KES" /><input className="field" inputMode="numeric" placeholder="Max" defaultValue={sp.get('max') ?? ''} onBlur={(e) => set('max', e.target.value)} aria-label="Maximum price in KES" /></div></div>
        <button className="nap-link" onClick={() => r.push(path)}>Clear all</button>
      </div>
    </aside>
  );
}
