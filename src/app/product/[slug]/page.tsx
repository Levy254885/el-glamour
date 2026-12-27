import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getProduct, getProducts } from '@/lib/data';
import { adminConfigured, db } from '@/lib/firebase-admin';
import { cld } from '@/lib/cloudinary';
import ProductBuy from '@/components/ProductBuy';
import ProductCard from '@/components/ProductCard';
import Slider from '@/components/Slider';
import RecentlyViewed from '@/components/RecentlyViewed';
export const revalidate = 60;
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProduct((await params).slug); if (!p) return {};
  const img = cld(p.images[0], 1200);
  return { title: p.seo?.title ?? p.name, description: p.seo?.description ?? p.description.slice(0, 155), alternates: { canonical: `/product/${p.slug}` }, openGraph: { title: p.name, description: p.description.slice(0, 155), images: img ? [img] : undefined } };
}
export default async function ProductPage({ params }: P) {
  const p = await getProduct((await params).slug); if (!p) notFound();
  const all = await getProducts(); const related = all.filter((x) => x.id !== p.id && (x.category === p.category || x.collections.some((c) => p.collections.includes(c)))).slice(0, 8);
  let stock: Record<string, number> = {};
  if (p.fulfilment === 'stocked' && adminConfigured) {
    const snaps = await db().getAll(...p.variants.map((v) => db().collection('inventory').doc(v.sku)));
    snaps.forEach((s, i) => { const d = s.data(); stock[p.variants[i].sku] = Math.max(0, (d?.onHand ?? 0) - (d?.reserved ?? 0)); });
  } else if (p.fulfilment === 'stocked') stock = Object.fromEntries(p.variants.map((v) => [v.sku, 10]));
  const url = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, sku: p.variants[0]?.sku, image: p.images.map((i) => cld(i, 1200)).filter(Boolean), brand: { '@type': 'Brand', name: 'ELEGLAMOUR' }, offers: { '@type': 'Offer', priceCurrency: 'KES', price: p.price, availability: p.fulfilment === 'sourced' || Object.values(stock).some((n) => n > 0) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: `${url}/product/${p.slug}` } };
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ['Clothing', '/shop'], [p.name, `/product/${p.slug}`]].map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: url + h })) };
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-4 sm:px-6 md:py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(bc) }} />
      <nav aria-label="Breadcrumb" className="mb-4 text-[11px] uppercase tracking-nap text-charcoal/60"><Link href="/shop">Clothing</Link> / <Link href={`/shop?category=${p.category}`} className="capitalize">{p.category}</Link></nav>
      <ProductBuy product={p} stock={stock} />
      {related.length > 0 && <section className="mt-20"><h2 className="mb-6 text-center font-serif text-2xl">You may also like</h2><Slider label="Related products">{related.map((r) => <ProductCard key={r.id} p={r} />)}</Slider></section>}
      <RecentlyViewed current={p} />
    </div>
  );
}
