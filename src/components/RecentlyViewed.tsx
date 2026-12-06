'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Product } from '@/lib/types';
import { useStore } from './Providers';
type R = { slug: string; name: string; price: number };
export default function RecentlyViewed({ current }: { current: Product }) {
  const [list, setList] = useState<R[]>([]); const { money } = useStore();
  useEffect(() => {
    try {
      const prev: R[] = JSON.parse(localStorage.getItem('el_recent') ?? '[]');
      setList(prev.filter((x) => x.slug !== current.slug).slice(0, 4));
      localStorage.setItem('el_recent', JSON.stringify([{ slug: current.slug, name: current.name, price: current.price }, ...prev.filter((x) => x.slug !== current.slug)].slice(0, 8)));
    } catch { /* ignore */ }
  }, [current]);
  if (!list.length) return null;
  return <section className="mt-16"><h2 className="mb-4 text-center font-serif text-2xl">Recently viewed</h2><ul className="flex flex-wrap justify-center gap-6 text-center text-[13px]">{list.map((r) => <li key={r.slug}><Link href={`/product/${r.slug}`} className="underline">{r.name}</Link><div className="text-charcoal/60">{money(r.price)}</div></li>)}</ul></section>;
}
