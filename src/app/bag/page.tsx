'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from '@/components/Providers';
import ProductImage from '@/components/ProductImage';
import type { PricedLine } from '@/lib/types';
export default function Bag() {
  const { items, setQty, remove, money, currency } = useStore();
  const [lines, setLines] = useState<PricedLine[]>([]); const [sub, setSub] = useState(0); const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!items.length) { setLines([]); setSub(0); setLoading(false); return; }
    const t = setTimeout(() => fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, currency }) }).then((r) => r.json()).then((j) => { setLines(j.lines ?? []); setSub(j.subtotal ?? 0); }).finally(() => setLoading(false)), 150);
    return () => clearTimeout(t);
  }, [items, currency]);
  const blocked = lines.some((l) => !l.available);
  if (!items.length) return <div className="py-24 text-center"><h1 className="font-serif text-3xl">Your bag is empty</h1><Link href="/shop" className="btn mt-6">Continue shopping</Link></div>;
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 md:py-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <div><h1 className="font-serif text-3xl">Shopping bag</h1>
        <ul className="mt-6 divide-y border-y">{lines.map((l) => (
          <li key={l.sku} className="flex gap-4 py-5">
            <div className="relative aspect-[4/5] w-20 shrink-0 sm:w-24"><ProductImage src={l.image} alt={l.name} sizes="96px" /></div>
            <div className="min-w-0 flex-1 text-[13px]"><p className="text-[11px] font-semibold uppercase tracking-nap">ELEGLAMOUR</p><p>{l.name}</p><p className="text-charcoal/60">{l.color} · {l.size}</p>
              {l.fulfilment === 'sourced' && <p className="text-[11px] text-gold">Sourced to order</p>}
              {l.message && <p role="alert" className="text-[12px] text-[#b3261e]">{l.message}</p>}
              <div className="mt-3 flex items-center gap-3"><button aria-label="Decrease" className="h-7 w-7 border" onClick={() => setQty(l.sku, l.qty - 1)}>−</button><span>{l.qty}</span><button aria-label="Increase" className="h-7 w-7 border" disabled={l.qty >= l.maxQty} onClick={() => setQty(l.sku, l.qty + 1)}>+</button><button onClick={() => remove(l.sku)} className="ml-4 text-[11px] uppercase tracking-nap underline">Remove</button></div></div>
            <p className="text-[13px]">{money(l.lineKes)}</p>
          </li>))}</ul>
        {loading && <p className="mt-4 text-charcoal/50">Updating…</p>}</div>
      <aside className="h-fit bg-ivory p-6"><h2 className="label text-charcoal">Order summary</h2>
        <div className="mt-4 flex justify-between text-[13px]"><span>Subtotal</span><span>{money(sub)}</span></div>
        <p className="mt-2 text-[12px] text-charcoal/60">Delivery and discount codes are calculated at checkout.</p>
        <Link href="/checkout" aria-disabled={blocked} className={`btn mt-6 w-full ${blocked ? 'pointer-events-none opacity-40' : ''}`}>Checkout</Link>
        {blocked && <p className="mt-2 text-[12px] text-[#b3261e]">Please resolve unavailable items to continue.</p>}</aside>
    </div>
  );
}
