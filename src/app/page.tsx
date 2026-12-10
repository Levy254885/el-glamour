import Link from 'next/link';
import { getBanners, getCollections, getProducts } from '@/lib/data';
import { getSiteSettings } from '@/lib/site-settings';
import ProductCard from '@/components/ProductCard';
import ProductImage from '@/components/ProductImage';
export const revalidate = 60;
function Row({ title, sub, href, cta, items }: { title: string; sub: string; href: string; cta: string; items: Awaited<ReturnType<typeof getProducts>> }) {
  if (!items.length) return null;
  return (
    <section className="mx-auto mt-12 grid max-w-[1400px] gap-6 px-4 sm:px-6 md:mt-16 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="self-center"><h2 className="font-serif text-3xl md:text-4xl">{title}</h2><p className="mt-3 text-[13px] text-charcoal/70">{sub}</p><Link href={href} className="btn mt-6">{cta}</Link></div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{items.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  );
}
export default async function Home() {
  const [products, banners, collections, site] = await Promise.all([getProducts(), getBanners(), getCollections(), getSiteSettings()]);
  const h = site.home;
  const hero = banners.find((b) => b.slot === 'hero'); const editorial = banners.filter((b) => b.slot !== 'hero');
  const isNew = products.filter((p) => p.isNew); const best = products.filter((p) => p.bestSeller); const feat = products.filter((p) => p.featured);
  return (
    <>
      {hero && (
        <section className="mx-auto mt-4 grid max-w-[1400px] items-center gap-6 px-4 sm:px-6 md:mt-6 lg:grid-cols-[1.4fr_1fr]">
          <Link href={hero.href} className="relative block aspect-[4/3] overflow-hidden"><ProductImage src={hero.image} alt={hero.title} sizes="(max-width:768px) 100vw, 60vw" priority /></Link>
          <div className="lg:pl-16"><h1 className="font-serif text-3xl md:text-4xl">{hero.title}</h1><p className="mt-3 max-w-xs text-[13px]">{hero.subtitle}</p><Link href={hero.href} className="mt-4 inline-block border-b border-charcoal text-[13px]">{hero.cta}</Link></div>
        </section>
      )}
      {h.show.newIn && <Row title={h.newInTitle} sub={`${isNew.length} new items. ${h.newInSub}`} href="/shop?flag=new" cta="Shop New In" items={isNew} />}
      {h.show.best && <Row title={h.bestTitle} sub={h.bestSub} href="/shop?flag=best" cta="Shop best sellers" items={best} />}
      {h.show.collections && collections.length > 0 && <section className="mx-auto mt-12 max-w-[1400px] px-4 sm:px-6 md:mt-16"><h2 className="mb-6 text-center font-serif text-3xl">{h.collectionsTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{collections.map((c) => <Link key={c.id} href={`/collections/${c.slug}`} className="group block"><div className="relative aspect-[3/4] overflow-hidden"><ProductImage src={c.image} alt={c.name} sizes="33vw" /></div><p className="mt-3 text-center font-serif text-xl">{c.name}</p><p className="text-center text-[12px] text-charcoal/60">{c.description}</p></Link>)}</div></section>}
      {editorial.map((b) => <section key={b.id} className="mx-auto mt-12 grid max-w-[1400px] gap-6 px-4 sm:px-6 md:mt-16 md:grid-cols-2"><div className="relative aspect-[4/3] overflow-hidden"><ProductImage src={b.image} alt={b.title} sizes="50vw" /></div><div className="flex flex-col items-start justify-center bg-blush p-6 sm:p-10"><h2 className="font-serif text-3xl">{b.title}</h2><p className="mt-3 text-[13px]">{b.subtitle}</p><Link href={b.href} className="btn mt-6">{b.cta ?? 'Shop now'}</Link></div></section>)}
      {h.show.trending && <Row title={h.trendingTitle} sub={h.trendingSub} href="/shop" cta="Shop all" items={feat} />}
      {h.show.story && <section className="mx-auto mt-20 max-w-3xl px-6 text-center"><p className="label text-gold">{h.storyKicker}</p><h2 className="mt-3 font-serif text-3xl">{h.storyTitle}</h2><p className="mt-4 text-[13px] leading-relaxed text-charcoal/70">{h.storyBody}</p><Link href="/info/about" className="btn-outline mt-6">Our story</Link></section>}
    </>
  );
}
