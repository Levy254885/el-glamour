import { unstable_cache } from 'next/cache';
import { adminConfigured, db } from './firebase-admin';
import { demoBanners, demoCategories, demoCollections, demoProducts, demoZones } from './demo-data';
import type { Banner, Category, Collection, Product, ShippingZone } from './types';

// Shared across requests and invalidated instantly when an admin saves (revalidateTag('catalog')); otherwise refreshed every 5 minutes.
const readCollection = unstable_cache(
  async (name: string) => { const s = await db().collection(name).get(); return s.docs.map((d) => ({ id: d.id, ...d.data() })); },
  ['firestore-collection'], { revalidate: 300, tags: ['catalog'] },
);
async function list<T>(name: string, fallback: T[]): Promise<T[]> {
  if (!adminConfigured) return fallback;
  try { const rows = (await readCollection(name)) as unknown as T[]; return rows.length ? rows : fallback; } catch { return fallback; }
}
/** Firestore documents can be incomplete (e.g. saved by an older form). Fill safe defaults so a bad record can never crash the storefront. */
function normalizeProduct(p: Product): Product {
  return { ...p, slug: p.slug || p.id, name: p.name || 'Untitled product', description: p.description ?? '', price: Number(p.price) || 0, images: Array.isArray(p.images) ? p.images : [],
    collections: Array.isArray(p.collections) ? p.collections : [], variants: Array.isArray(p.variants) ? p.variants : [], category: p.category ?? '', fulfilment: p.fulfilment === 'sourced' ? 'sourced' : 'stocked' };
}
export async function getProducts(): Promise<Product[]> {
  const all = await list<Product>('products', demoProducts);
  // Only live products that can actually be bought (have a price and at least one size/colour variant).
  return all.filter((p) => p.status === 'active').map(normalizeProduct).filter((p) => p.price > 0 && p.variants.length > 0);
}
export async function getProduct(slug: string) { return (await getProducts()).find((p) => p.slug === slug) ?? null; }
export const getProductById = async (id: string) => (await getProducts()).find((p) => p.id === id) ?? null;
export const getCategories = () => list<Category>('categories', demoCategories);
export const getCollections = () => list<Collection>('collections', demoCollections);
export const getBanners = async () => (await list<Banner>('banners', demoBanners)).filter((b) => b.active);
export const getZones = () => list<ShippingZone>('shipping_zones', demoZones);

export interface Query { q?: string; category?: string; collection?: string; size?: string; color?: string; min?: number; max?: number; avail?: string; sort?: string; flag?: string; page?: number }
export const PAGE_SIZE = 24;
export function filterProducts(all: Product[], f: Query) {
  let r = all.filter((p) => {
    if (f.category && f.category !== 'all' && p.category !== f.category) return false;
    if (f.collection && !p.collections.includes(f.collection)) return false;
    if (f.size && !p.variants.some((v) => v.size === f.size)) return false;
    if (f.color && !p.variants.some((v) => v.color === f.color)) return false;
    if (f.min && p.price < f.min) return false;
    if (f.max && p.price > f.max) return false;
    if (f.avail && p.fulfilment !== f.avail) return false;
    if (f.flag === 'new' && !p.isNew) return false;
    if (f.flag === 'best' && !p.bestSeller) return false;
    if (f.flag === 'sale' && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;
    if (f.q) { const q = f.q.toLowerCase(); if (!(p.name + ' ' + p.category + ' ' + p.description).toLowerCase().includes(q)) return false; }
    return true;
  });
  const by: Record<string, (a: Product, b: Product) => number> = {
    newest: (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0) || Number(!!b.isNew) - Number(!!a.isNew),
    'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price,
    best: (a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0) || Number(!!b.bestSeller) - Number(!!a.bestSeller),
  };
  if (f.sort && by[f.sort]) r = [...r].sort(by[f.sort]);
  return r;
}
