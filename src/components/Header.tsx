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
        {/* 3 columns: left tools | centred logo | right tools. The logo can never run into the buttons. */}
        <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3 justify-self-start lg:gap-4">
            <button className="-ml-2 p-2 text-lg leading-none lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
            <Link href={user ? '/account' : '/login'} className="nap-link hidden lg:inline">{user ? 'Account' : 'Sign in'}</Link>
            <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="hidden bg-transparent py-0 text-[11px] tracking-nap lg:block [&>option]:text-black">
              {currencies.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <Link href="/" className="justify-self-center whitespace-nowrap font-serif text-[13px] tracking-[0.12em] min-[380px]:text-[15px] min-[380px]:tracking-[0.18em] sm:text-xl sm:tracking-[0.28em] lg:text-2xl lg:tracking-[0.3em]">{site.brandName}</Link>
          <div className="flex items-center justify-end gap-1 sm:gap-4">
            <button className="nap-link flex items-center p-2" onClick={() => setSearch(true)} aria-label="Search">
              <svg className="sm:hidden" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></svg>
              <span className="hidden sm:inline">Search</span>
            </button>
            <Link href="/account/wishlist" aria-label="Wish list" className="hidden lg:inline">☆{wish.length > 0 && <sup>{wish.length}</sup>}</Link>
            <Link href="/bag" aria-label={`Bag, ${count} items`} className="nap-link relative flex items-center p-2">
              <svg className="sm:hidden" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 8V6a3 3 0 016 0v2" /></svg>
              {count > 0 && <span className="absolute right-0 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-semibold leading-none text-charcoal sm:hidden">{count}</span>}
              <span className="hidden sm:inline">Bag{count > 0 && ` (${count})`}</span>
            </Link>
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
