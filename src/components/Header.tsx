'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useStore } from './Providers';
import type { Product } from '@/lib/types';

const NAV: [string, string][] = [['New In', '/shop?flag=new'], ['Clothing', '/shop'], ['Dresses', '/shop?category=dresses'], ['Tops', '/shop?category=tops'], ['Bottoms', '/shop?category=trousers'], ['Outerwear', '/shop?category=outerwear'], ['Accessories', '/shop?category=accessories'], ['Collections', '/collections'], ['Sale', '/shop?flag=sale']];

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const r = useRouter(); const { money } = useStore();
  const [q, setQ] = useState(''); const [res, setRes] = useState<{ products: Product[]; categories: string[] } | null>(null);
  useEffect(() => { if (q.trim().length < 2) { setRes(null); return; } const t = setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(q)}`).then((x) => x.json()).then(setRes).catch(() => setRes(null)), 200); return () => clearTimeout(t); }, [q]);
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-white" role="dialog" aria-modal="true" aria-label="Search">
      <div className="mx-auto max-w-3xl px-5 pt-8">
        <div className="flex items-center gap-4 border-b border-charcoal pb-3">
          <form className="flex-1" onSubmit={(e) => { e.preventDefault(); onClose(); r.push(`/shop?q=${encodeURIComponent(q)}`); }}>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for items and categories" className="w-full border-0 p-0 text-lg focus:ring-0" aria-label="Search" />
          </form>
          <button onClick={onClose} className="nap-link">Close</button>
        </div>
        {res && res.products.length === 0 && res.categories.length === 0 && <p className="py-10 text-center text-charcoal/60">No results for “{q}”. Try a different word or browse <Link onClick={onClose} className="underline" href="/shop">all clothing</Link>.</p>}
        {res && res.categories.length > 0 && <div className="py-5"><p className="label mb-2">Categories</p>{res.categories.map((c) => <Link key={c} onClick={onClose} href={`/shop?category=${c}`} className="mr-4 capitalize underline">{c}</Link>)}</div>}
        {res && res.products.length > 0 && <ul className="divide-y">{res.products.map((p) => <li key={p.id}><Link onClick={onClose} href={`/product/${p.slug}`} className="flex justify-between py-3"><span>{p.name}</span><span className="text-charcoal/60">{money(p.price)}</span></Link></li>)}</ul>}
        {!res && <p className="py-10 text-center text-charcoal/50">Start typing to search.</p>}
      </div>
    </div>
  );
}

export default function Header() {
  const { count, user, currency, setCurrency, currencies, wish } = useStore();
  const [menu, setMenu] = useState(false); const [search, setSearch] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-charcoal text-white">
      <div className="hidden items-center justify-between border-b border-white/10 px-6 py-2 text-[11px] tracking-wide md:flex">
        <span>Free delivery thresholds apply — see delivery information</span>
        <Link href="/info/shipping" className="underline-offset-4 hover:underline">Shipping &amp; returns</Link>
      </div>
      <div className="relative flex h-14 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-4">
          <button className="md:hidden" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
          <Link href={user ? '/account' : '/login'} className="nap-link hidden md:inline">{user ? 'Account' : 'Sign in'}</Link>
          <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="hidden bg-transparent py-0 text-[11px] tracking-nap md:block [&>option]:text-black">
            {currencies.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <Link href="/" className="absolute left-1/2 -translate-x-1/2 font-serif text-xl tracking-[0.3em] md:text-2xl">ELEG LAMOUR</Link>
        <div className="flex items-center gap-4">
          <button className="nap-link" onClick={() => setSearch(true)}>Search</button>
          <Link href="/account/wishlist" aria-label="Wish list" className="hidden md:inline">☆{wish.length > 0 && <sup>{wish.length}</sup>}</Link>
          <Link href="/bag" aria-label={`Bag, ${count} items`} className="nap-link">Bag{count > 0 && ` (${count})`}</Link>
        </div>
      </div>
      <nav aria-label="Main" className="hidden justify-center gap-7 pb-3 md:flex">
        {NAV.map(([l, h]) => <Link key={l} href={h} className={`nap-link ${l === 'Sale' ? 'text-[#ff8a80]' : ''}`}>{l}</Link>)}
      </nav>
      {menu && (
        <div className="fixed inset-0 z-50 overflow-auto bg-white text-charcoal" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between border-b px-4 py-4"><span className="font-serif tracking-[0.3em]">ELEG LAMOUR</span><button onClick={() => setMenu(false)} aria-label="Close menu">✕</button></div>
          <ul className="divide-y px-4">
            {NAV.map(([l, h]) => <li key={l}><Link onClick={() => setMenu(false)} href={h} className="block py-4 text-sm uppercase tracking-nap">{l}</Link></li>)}
            <li><Link onClick={() => setMenu(false)} href={user ? '/account' : '/login'} className="block py-4 text-sm uppercase tracking-nap">{user ? 'Account' : 'Sign in / Register'}</Link></li>
            <li className="py-4"><label className="label">Currency <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="ml-2 border-0 border-b">{currencies.map((c) => <option key={c}>{c}</option>)}</select></label></li>
          </ul>
        </div>
      )}
      {search && <SearchOverlay onClose={() => setSearch(false)} />}
    </header>
  );
}
