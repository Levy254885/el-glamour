import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { DEFAULT_PAGES } from '@/lib/default-pages';
import { getCustomPage } from '@/lib/site-settings';
export const revalidate = 60;
type P = { params: Promise<{ slug: string }> };
async function load(slug: string) { return (await getCustomPage(slug)) ?? DEFAULT_PAGES[slug] ?? null; }
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await load((await params).slug); return p ? { title: p.title } : {}; }
export default async function Info({ params }: P) {
  const p = await load((await params).slug); if (!p) notFound();
  return <article className="mx-auto max-w-2xl px-4 py-16"><h1 className="font-serif text-3xl">{p.title}</h1><div className="mt-6 space-y-4 text-[14px] leading-relaxed">{p.body.map((t, i) => <p key={i}>{t}</p>)}</div></article>;
}
