'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from '@/components/Providers';
import type { Product } from '@/lib/types';
import WishButton from '@/components/WishButton';
export default function Wishlist() {
  const { wish, user, authReady, money } = useStore(); const [all, setAll] = useState<Product[]>([]);
  useEffect(() => { fetch('/api/catalogue').then((r) => r.json()).then(setAll).catch(() => {}); }, []);
  if (!authReady) return <p className="py-24 text-center">Loading…</p>;
  if (!user) return <div className="py-24 text-center"><p>Sign in to see your wish list.</p><Link href="/login?next=/account/wishlist" className="btn mt-4">Sign in</Link></div>;
  const items = all.filter((p) => wish.includes(p.id));
  return <div className="mx-auto max-w-5xl px-4 py-12"><h1 className="font-serif text-3xl">Wish list</h1>{items.length === 0 ? <p className="mt-6">Nothing saved yet.</p> : <ul className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">{items.map((p) => <li key={p.id} className="text-[13px]"><Link href={`/product/${p.slug}`} className="underline">{p.name}</Link><div>{money(p.price)}</div><WishButton id={p.id} /></li>)}</ul>}</div>;
}
