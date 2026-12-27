'use client';
import { useMemo, useRef, useState } from 'react';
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
  const scroller = useRef<HTMLDivElement>(null);
  const sizes = useMemo(() => [...new Set(p.variants.map((v) => v.size))], [p]);
  const variant = p.variants.find((v) => v.color === color && v.size === size);
  const avail = (sz: string) => { const v = p.variants.find((x) => x.color === color && x.size === sz); return !!v && (p.fulfilment === 'sourced' || (stock[v.sku] ?? 0) > 0); };
  const max = variant ? (p.fulfilment === 'sourced' ? 5 : Math.min(10, stock[variant.sku] ?? 0)) : 1;
  const gallery = p.images.length ? p.images : [undefined];

  function addToBag() {
    if (!variant) { toast('Please choose a size'); document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (qty > max) { toast(`Only ${max} available`); return; }
    add({ productId: p.id, sku: variant.sku, qty }); toast('Added to your bag');
  }
  const goTo = (i: number) => { setImg(i); const el = scroller.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }); };
  // Phones/tablets: swipe through photos. Desktop: one photo at a time with hover zoom (mouse only, never touch).
  const onScroll = () => { const el = scroller.current; if (el && el.clientWidth) setImg(Math.round(el.scrollLeft / el.clientWidth)); };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || window.innerWidth < 1024) return;
    const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:grid-cols-[72px_minmax(0,1fr)_minmax(0,420px)] lg:gap-8">
      <div className="hidden flex-col gap-2 lg:flex">{gallery.map((g, i) => <button key={i} onClick={() => goTo(i)} aria-label={`View image ${i + 1}`} className={`relative aspect-[4/5] w-full border ${i === img ? 'border-charcoal' : 'border-transparent'}`}><ProductImage src={g} alt="" sizes="72px" /></button>)}</div>

      <div className="min-w-0">
        <div ref={scroller} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] lg:overflow-visible [&::-webkit-scrollbar]:hidden">
          {gallery.map((g, i) => (
            <div key={i} onPointerMove={onMove} onPointerLeave={() => setZoom(null)} className={`relative aspect-[4/5] w-full shrink-0 snap-center overflow-hidden bg-ivory lg:cursor-zoom-in ${i === img ? '' : 'lg:hidden'}`}>
              <div className="h-full w-full transition-transform duration-100" style={zoom && i === img ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
                <ProductImage src={g} alt={`${p.name} — image ${i + 1}`} sizes="(max-width:1023px) 100vw, 50vw" priority={i === 0} />
              </div>
            </div>
          ))}
        </div>
        {gallery.length > 1 && <div className="mt-3 flex justify-center gap-2 lg:hidden" aria-label="Photos">{gallery.map((_, i) => <button key={i} aria-label={`Photo ${i + 1}`} onClick={() => goTo(i)} className={`h-2 w-2 rounded-full ${i === img ? 'bg-charcoal' : 'bg-charcoal/25'}`} />)}</div>}
      </div>

      <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <h1 className="font-serif text-2xl tracking-wide md:text-3xl">ELEGLAMOUR</h1><p className="mt-1 text-[14px] text-charcoal/80 md:text-[13px]">{p.name}</p>
        <Price kes={p.price} compare={p.compareAtPrice} className="mt-3 block text-[14px] font-semibold md:text-[13px]" />
        <p className="mt-4 text-[12px]"><span className="text-charcoal/60">Colour:</span> {color}</p>
        <div className="mt-2 flex flex-wrap gap-2">{colors.map(([c, h]) => <button key={c} onClick={() => { setColor(c); setSize(''); }} aria-label={c} aria-pressed={c === color} className={`h-8 w-8 rounded-full border ${c === color ? 'ring-2 ring-charcoal ring-offset-2' : 'border-charcoal/20'}`} style={{ background: h ?? '#ccc' }} />)}</div>
        <div id="size-picker" className="mt-5 flex justify-between text-[12px]"><span className="text-charcoal/60">Size:</span><Link href="/info/size-guide" className="underline">View size guide</Link></div>
        <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Size">{sizes.map((s) => <button key={s} role="radio" aria-checked={s === size} disabled={!avail(s)} onClick={() => { setSize(s); setQty(1); }} className={`min-h-[44px] border text-[12px] ${s === size ? 'border-charcoal bg-charcoal text-white' : 'border-charcoal/30'} disabled:text-charcoal/30 disabled:line-through`}>{s}</button>)}</div>
        {p.fulfilment === 'sourced' ? <div className="mt-4 border border-gold/60 bg-ivory p-3 text-[12px]"><b>Sourced to order.</b> {p.sourcing ? `We source this piece after you order. Estimated ${p.sourcing.minDays}–${p.sourcing.maxDays} days before dispatch (estimate, not a guarantee).` : 'We source this piece after you order.'}{p.sourcing?.note ? ` ${p.sourcing.note}` : ''}</div>
          : <p className="mt-4 text-[12px] text-charcoal/70">{variant ? ((stock[variant.sku] ?? 0) <= 2 ? `Only ${stock[variant.sku] ?? 0} left` : 'In stock — ready to dispatch') : 'Select a size to see availability'}</p>}
        <div className="mt-4 flex items-center gap-3"><span className="label">Qty</span><button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="h-10 w-10 border">−</button><span aria-live="polite" className="w-5 text-center">{qty}</span><button aria-label="Increase quantity" onClick={() => setQty(Math.min(Math.max(1, max), qty + 1))} className="h-10 w-10 border">+</button></div>
        <button onClick={addToBag} className="btn mt-5 w-full">Add to bag</button>
        <div className="mt-2"><WishButton id={p.id} label /></div>
        <div className="mt-6 divide-y border-y text-[13px]">
          <details open className="py-3"><summary className="cursor-pointer text-[11px] uppercase tracking-nap">Description</summary><p className="mt-3 leading-relaxed">{p.description}</p>{p.details && <ul className="mt-2 list-disc pl-5">{p.details.map((d) => <li key={d}>{d}</li>)}</ul>}</details>
          <details className="py-3"><summary className="cursor-pointer text-[11px] uppercase tracking-nap">Delivery &amp; returns</summary><p className="mt-3 leading-relaxed">Delivery options and costs are shown at checkout for your country. Sourced-to-order items ship once received and quality-checked. See <Link className="underline" href="/info/shipping">shipping</Link> and <Link className="underline" href="/info/returns">returns</Link>.</p></details>
        </div>
        <p className="mt-3 text-[11px] text-charcoal/50">SKU {variant?.sku ?? p.variants[0]?.sku}</p>
      </div>

      {/* Phone only: price + add-to-bag stay within thumb reach while scrolling the details */}
      <div className="h-16 md:hidden" aria-hidden />
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t bg-white px-4 py-3 md:hidden" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <Price kes={p.price} compare={p.compareAtPrice} className="text-[13px] font-semibold" />
        <button onClick={addToBag} className="btn flex-1 !py-3">{variant ? 'Add to bag' : 'Choose a size'}</button>
      </div>
    </div>
  );
}
