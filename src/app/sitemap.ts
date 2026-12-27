import type { MetadataRoute } from 'next';
import { getCollections, getProducts } from '@/lib/data';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
  const [p, c] = await Promise.all([getProducts(), getCollections()]);
  return [...['', '/shop', '/collections', '/contact', '/info/about', '/info/faq', '/info/shipping', '/info/returns', '/info/size-guide'].map((u) => ({ url: base + u })),
    ...p.map((x) => ({ url: `${base}/product/${x.slug}` })), ...c.map((x) => ({ url: `${base}/collections/${x.slug}` }))];
}
