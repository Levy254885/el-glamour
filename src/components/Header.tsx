'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useStore } from './Providers';
import type { Product } from '@/lib/types';
import type { SiteSettings } from '@/lib/site-settings';

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const r = useRouter(); const { money } = useStore();
  const [q, setQ] = useState(''); const [res, setRes] = useState<{ products: Product[]; categories: string[] } | null>(null);
  useEffect(() => { if (q.trim().length < 2) { setRes(null); return; } const t = setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(q)}`).then((x) => x.json()).then(setRes).catch(() => setRes(null)), 200); return () => clearTimeout(t); }, [q]);
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-white" role="dialog" aria-modal="true" aria-label="Search">
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-5 sm:pt-8">
        <div className="flex items-center gap-4 border-b border-charcoal pb-3">
          <form className="min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); onClose(); r.push(`/shop?q=${encodeURIComponent(q)}`); }}>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for items and categories" className="w-full border-0 p-0 text-base focus:ring-0 sm:text-lg" aria-label="Search" />
          </form>
          <button onClick={onClose} className="nap-link shrink-0">Close</button>
        </div>
        {res && res.products.length === 0 && res.categories.length === 0 && <p className="py-10 text-center text-charcoal/60">No results for “{q}”. Try a different word or browse <Link onClick={onClose} className="underline" href="/shop">all clothing</Link>.</p>}
        {res && res.categories.length > 0 && <div className="py-5"><p className="label mb-2">Categories</p>{res.categories.map((c) => <Link key={c} onClick={onClose} href={`/shop?category=${c}`} className="mr-4 capitalize underline">{c}</Link>)}</div>}
        {res && res.products.length > 0 && <ul className="divide-y">{res.products.map((p) => <li key={p.id}><Link onClick={onClose} href={`/product/${p.slug}`} className="flex justify-between gap-3 py-3"><span className="min-w-0 truncate">{p.name}</span><span className="shrink-0 text-charcoal/60">{money(p.price)}</span></Link></li>)}</ul>}
        {!res && <p className="py-10 text-center text-charcoal/50">Start typing to search.</p>}
      </div>
    </div>
  );
}

export default function Header({ site }: { site: SiteSettings }) {
  const { count, user, currency, setCurrency, currencies, wish } = useStore();
  const [menu, setMenu] = useState(false); const [search, setSearch] = useState(false);
  const NAV = site.nav.map((n) => [n.label, n.href, !!n.highlight] as const);
  return (
    <>
      {/* Announcement bar scrolls away; only the main header stays pinned (saves screen space on phones) */}
      <div className="bg-charcoal px-3 py-1.5 text-center text-[11px] tracking-wide text-white/90">
        <span className="line-clamp-1">{site.announcement}</span>
        {site.announcementHref && <Link href={site.announcementHref} className="ml-3 hidden underline-offset-4 hover:underline md:inline">{site.announcementLinkLabel}</Link>}
      </div>
      <header className="sticky top-0 z-40 bg-charcoal text-white">
        <div className="relative flex h-14 items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3 lg:gap-4">
            <button className="-ml-1 p-2 text-lg lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
            <Link href={user ? '/account' : '/login'} className="nap-link hidden lg:inline">{user ? 'Account' : 'Sign in'}</Link>
            <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="hidden bg-transparent py-0 text-[11px] tracking-nap lg:block [&>option]:text-black">
              {currencies.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <Link href="/" className="pointer-events-auto absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-serif text-[15px] tracking-[0.2em] min-[400px]:text-lg sm:text-xl sm:tracking-[0.28em] lg:text-2xl lg:tracking-[0.3em]">{site.brandName}</Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <button className="nap-link p-1" onClick={() => setSearch(true)}>Search</button>
            <Link href="/account/wishlist" aria-label="Wish list" className="hidden lg:inline">☆{wish.length > 0 && <sup>{wish.length}</sup>}</Link>
            <Link href="/bag" aria-label={`Bag, ${count} items`} className="nap-link p-1">Bag{count > 0 && ` (${count})`}</Link>
          </div>
        </div>
        <nav aria-label="Main" className="hidden flex-wrap justify-center gap-x-5 gap-y-1 px-4 pb-3 lg:flex xl:gap-x-7">
          {NAV.map(([l, h, hl]) => <Link key={l} href={h} className={`nap-link ${hl ? 'text-[#ff8a80]' : ''}`}>{l}</Link>)}
        </nav>
      </header>
      {menu && (
        <div className="fixed inset-0 z-50 overflow-auto bg-white text-charcoal" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between border-b px-4 py-4"><span className="font-serif tracking-[0.25em]">{site.brandName}</span><button className="p-2" onClick={() => setMenu(false)} aria-label="Close menu">✕</button></div>
          <ul className="divide-y px-4 pb-10">
            {NAV.map(([l, h]) => <li key={l}><Link onClick={() => setMenu(false)} href={h} className="block py-4 text-sm uppercase tracking-nap">{l}</Link></li>)}
            <li><Link onClick={() => setMenu(false)} href="/account/wishlist" className="block py-4 text-sm uppercase tracking-nap">Wish list</Link></li>
            <li><Link onClick={() => setMenu(false)} href={user ? '/account' : '/login'} className="block py-4 text-sm uppercase tracking-nap">{user ? 'Account' : 'Sign in / Register'}</Link></li>
            <li className="py-4"><label className="label">Currency <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="ml-2 border-0 border-b">{currencies.map((c) => <option key={c}>{c}</option>)}</select></label></li>
          </ul>
        </div>
      )}
      {search && <SearchOverlay onClose={() => setSearch(false)} />}
    </>
  );
}
