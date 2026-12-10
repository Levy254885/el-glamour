import Link from 'next/link';
import type { Metadata } from 'next';
import { filterProducts, getCategories, getProducts, PAGE_SIZE, type Query } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import ShopFilters from '@/components/ShopFilters';
export const metadata: Metadata = { title: 'Clothing', alternates: { canonical: '/shop' } };
type SP = Promise<Record<string, string | undefined>>;
export default async function Shop({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q: Query = { q: sp.q, category: sp.category, collection: sp.collection, size: sp.size, color: sp.color, min: sp.min ? Number(sp.min) : undefined, max: sp.max ? Number(sp.max) : undefined, avail: sp.avail, sort: sp.sort, flag: sp.flag, page: Number(sp.page ?? 1) || 1 };
  const [all, cats] = await Promise.all([getProducts(), getCategories()]);
  const result = filterProducts(all, q); const page = q.page!; const pages = Math.max(1, Math.ceil(result.length / PAGE_SIZE));
  const items = result.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const sizes = [...new Set(all.flatMap((p) => p.variants.map((v) => v.size)))]; const colors = [...new Set(all.flatMap((p) => p.variants.map((v) => v.color)))];
  const title = sp.flag === 'new' ? 'New In' : sp.flag === 'sale' ? 'Sale' : sp.flag === 'best' ? 'Best sellers' : sp.q ? `Results for “${sp.q}”` : sp.category ? cats.find((c) => c.slug === sp.category)?.name ?? 'Clothing' : 'Clothing';
  const href = (n: number) => { const u = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); u.set('page', String(n)); return `/shop?${u}`; };
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 md:py-8">
      <h1 className="text-center font-serif text-3xl">{title}</h1><p className="mt-1 text-center text-[12px] text-charcoal/60">{result.length} results</p>
      <div className="mt-6 grid gap-6 md:mt-8 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <ShopFilters categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} sizes={sizes} colors={colors} />
        <div>
          {items.length === 0 ? <div className="py-20 text-center"><p>No products match your filters.</p><Link href="/shop" className="btn-outline mt-4">Clear filters</Link></div>
            : <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 sm:gap-y-10 lg:grid-cols-3 xl:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
          {pages > 1 && <nav aria-label="Pagination" className="mt-12 flex justify-center gap-3 text-[13px]">{Array.from({ length: pages }, (_, i) => <Link key={i} href={href(i + 1)} className={i + 1 === page ? 'underline' : 'text-charcoal/60'}>{i + 1}</Link>)}</nav>}
        </div>
      </div>
    </div>
  );
}
