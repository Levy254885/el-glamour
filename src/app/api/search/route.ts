import { NextResponse } from 'next/server';
import { filterProducts, getCategories, getProducts } from '@/lib/data';
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ products: [], categories: [] });
  const [all, cats] = await Promise.all([getProducts(), getCategories()]);
  return NextResponse.json({ products: filterProducts(all, { q }).slice(0, 8), categories: cats.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).map((c) => c.slug) });
}
