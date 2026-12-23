import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { filterProducts, getCategories, getCollections, getProducts, PAGE_SIZE } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import ProductImage from '@/components/ProductImage';
import ShopFilters from '@/components/ShopFilters';
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params; const c = (await getCollections()).find((x) => x.slug === slug);
  return c ? { title: c.name, description: c.description, alternates: { canonical: `/collections/${slug}` } } : {};
}
export default async function Collection({ params, searchParams }: P) {
  const { slug } = await params; const sp = await searchParams;
  const [cols, all, cats] = await Promise.all([getCollections(), getProducts(), getCategories()]);
  const c = cols.find((x) => x.slug === slug); if (!c) notFound();
  const page = Number(sp.page ?? 1) || 1;
  const res = filterProducts(all, { collection: c.id, category: sp.category, size: sp.size, color: sp.color, avail: sp.avail, sort: sp.sort, min: sp.min ? +sp.min : undefined, max: sp.max ? +sp.max : undefined });
  return (
    <div>
      <div className="relative h-48 sm:h-64 md:h-80"><ProductImage src={c.image} alt={c.name} sizes="100vw" /><div className="absolute inset-0 flex flex-col items-center justify-center bg-black/10 text-center"><h1 className="px-4 font-serif text-3xl md:text-4xl">{c.name}</h1><p className="mt-2 max-w-md text-[13px]">{c.description}</p></div></div>
      <div className="mx-auto mt-8 grid max-w-[1400px] gap-6 px-4 sm:px-6 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <ShopFilters categories={cats.map((x) => ({ slug: x.slug, name: x.name }))} sizes={[...new Set(all.flatMap((p) => p.variants.map((v) => v.size)))]} colors={[...new Set(all.flatMap((p) => p.variants.map((v) => v.color)))]} />
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 sm:gap-y-10 lg:grid-cols-3 xl:grid-cols-4">{res.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => <ProductCard key={p.id} p={p} />)}{res.length === 0 && <p className="col-span-full py-16 text-center">No products match these filters.</p>}</div>
      </div>
    </div>
  );
}
