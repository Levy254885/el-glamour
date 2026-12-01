'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/types';
import { useStore } from './Providers';
import ProductImage from './ProductImage';
import Price from './Price';
import WishButton from './WishButton';

export default function ProductBuy({ product: p, stock }: { product: Product; stock: Record<string, number> }) {
  const { add, toast } = useStore();
  const colors = useMemo(() => [...new Map(p.variants.map((v) => [v.color, v.colorHex])).entries()], [p]);
  const [color, setColor] = useState(colors[0]?.[0] ?? '');
  const [size, setSize] = useState(''); const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0); const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const sizes = useMemo(() => [...new Set(p.variants.map((v) => v.size))], [p]);
  const variant = p.variants.find((v) => v.color === color && v.size === size);
  const avail = (sz: string) => { const v = p.variants.find((x) => x.color === color && x.size === sz); return !!v && (p.fulfilment === 'sourced' || (stock[v.sku] ?? 0) > 0); };
  const max = variant ? (p.fulfilment === 'sourced' ? 5 : Math.min(10, stock[variant.sku] ?? 0)) : 1;
  const gallery = p.images.length ? p.images : [undefined];
  function addToBag() {
    if (!variant) { toast('Please select a size'); return; }
    if (qty > max) { toast(`Only ${max} available`); return; }
    add({ productId: p.id, sku: variant.sku, qty }); toast('Added to your bag');
  }
  return (
    <div className="grid gap-8 md:grid-cols-[80px_1fr_420px]">
      <div className="order-2 flex gap-2 md:order-1 md:flex-col">{gallery.map((g, i) => <button key={i} onClick={() => setImg(i)} aria-label={`View image ${i + 1}`} className={`relative aspect-[4/5] w-16 border ${i === img ? 'border-charcoal' : 'border-transparent'}`}><ProductImage src={g} alt="" sizes="80px" /></button>)}</div>
      <div className="order-1 md:order-2">
        <div className="relative aspect-[4/5] cursor-zoom-in overflow-hidden bg-ivory" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }} onMouseLeave={() => setZoom(null)}>
          <div className="h-full w-full transition-transform duration-100" style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}><ProductImage src={gallery[img]} alt={`${p.name} — image ${img + 1}`} sizes="(max-width:768px) 100vw, 50vw" priority /></div>
        </div>
      </div>
      <div className="order-3">
        <h1 className="font-serif text-3xl tracking-wide">ELEG LAMOUR</h1><p className="mt-1 text-[13px] text-charcoal/80">{p.name}</p>
        <Price kes={p.price} compare={p.compareAtPrice} className="mt-3 block text-[13px] font-semibold" />
        <p className="mt-4 text-[12px]"><span className="text-charcoal/60">Colour:</span> {color}</p>
        <div className="mt-2 flex gap-2">{colors.map(([c, h]) => <button key={c} onClick={() => { setColor(c); setSize(''); }} aria-label={c} aria-pressed={c === color} className={`h-7 w-7 rounded-full border ${c === color ? 'ring-2 ring-charcoal ring-offset-2' : 'border-charcoal/20'}`} style={{ background: h ?? '#ccc' }} />)}</div>
        <div className="mt-5 flex justify-between text-[12px]"><span className="text-charcoal/60">Size:</span><Link href="/info/size-guide" className="underline">View size guide</Link></div>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Size">{sizes.map((s) => <button key={s} role="radio" aria-checked={s === size} disabled={!avail(s)} onClick={() => { setSize(s); setQty(1); }} className={`border py-2.5 text-[12px] ${s === size ? 'border-charcoal bg-charcoal text-white' : 'border-charcoal/30'} disabled:text-charcoal/30 disabled:line-through`}>{s}</button>)}</div>
        {p.fulfilment === 'sourced' ? <div className="mt-4 border border-gold/60 bg-ivory p-3 text-[12px]"><b>Sourced to order.</b> {p.sourcing ? `We source this piece after you order. Estimated ${p.sourcing.minDays}–${p.sourcing.maxDays} days before dispatch (estimate, not a guarantee).` : 'We source this piece after you order.'}{p.sourcing?.note ? ` ${p.sourcing.note}` : ''}</div>
          : <p className="mt-4 text-[12px] text-charcoal/70">{variant ? ((stock[variant.sku] ?? 0) <= 2 ? `Only ${stock[variant.sku] ?? 0} left` : 'In stock — ready to dispatch') : 'Select a size to see availability'}</p>}
        <div className="mt-4 flex items-center gap-3"><span className="label">Qty</span><button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="h-8 w-8 border">−</button><span aria-live="polite">{qty}</span><button aria-label="Increase quantity" onClick={() => setQty(Math.min(Math.max(1, max), qty + 1))} className="h-8 w-8 border">+</button></div>
        <button onClick={addToBag} className="btn mt-5 w-full">Add to bag</button>
        <div className="mt-2"><WishButton id={p.id} label /></div>
        <div className="mt-6 divide-y border-y text-[13px]">
          <details open className="py-3"><summary className="cursor-pointer text-[11px] uppercase tracking-nap">Description</summary><p className="mt-3 leading-relaxed">{p.description}</p>{p.details && <ul className="mt-2 list-disc pl-5">{p.details.map((d) => <li key={d}>{d}</li>)}</ul>}</details>
          <details className="py-3"><summary className="cursor-pointer text-[11px] uppercase tracking-nap">Delivery &amp; returns</summary><p className="mt-3 leading-relaxed">Delivery options and costs are shown at checkout for your country. Sourced-to-order items ship once received and quality-checked. See <Link className="underline" href="/info/shipping">shipping</Link> and <Link className="underline" href="/info/returns">returns</Link>.</p></details>
        </div>
        <p className="mt-3 text-[11px] text-charcoal/50">SKU {variant?.sku ?? p.variants[0]?.sku}</p>
      </div>
    </div>
  );
}
