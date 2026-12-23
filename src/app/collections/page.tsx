import Link from 'next/link';
import type { Metadata } from 'next';
import { getCollections } from '@/lib/data';
import ProductImage from '@/components/ProductImage';
export const metadata: Metadata = { title: 'Collections' };
export default async function Collections() {
  const cols = await getCollections();
  return <div className="mx-auto max-w-[1400px] px-4 py-10 md:px-6"><h1 className="text-center font-serif text-3xl">Collections</h1><div className="mt-8 grid gap-4 md:grid-cols-3">{cols.map((c) => <Link key={c.id} href={`/collections/${c.slug}`}><div className="relative aspect-[3/4]"><ProductImage src={c.image} alt={c.name} sizes="33vw" /></div><p className="mt-3 text-center font-serif text-xl">{c.name}</p></Link>)}</div></div>;
}
