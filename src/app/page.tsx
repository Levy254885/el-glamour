import Link from 'next/link';
import { getBanners, getCollections, getProducts } from '@/lib/data';
import { getSiteSettings } from '@/lib/site-settings';
import ProductCard from '@/components/ProductCard';
import ProductImage from '@/components/ProductImage';
import Hero3D from '@/components/Hero3D';
import Slider from '@/components/Slider';
export const revalidate = 60;

function Row({ title, sub, href, cta, items }: { title: string; sub: string; href: string; cta: string; items: Awaited<ReturnType<typeof getProducts>> }) {
  if (!items.length) return null;
  return (
    <section className="mx-auto mt-12 grid max-w-[1400px] gap-6 px-4 sm:px-6 md:mt-16 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
      <div className="self-center text-center lg:text-left"><h2 className="font-serif text-3xl md:text-4xl">{title}</h2><p className="mt-3 text-[13px] text-charcoal/70">{sub}</p><Link href={href} className="btn mt-5">{cta}</Link></div>
      <Slider label={title}>{items.slice(0, 12).map((p) => <ProductCard key={p.id} p={p} />)}</Slider>
    </section>
  );
}

export default async function Home() {
  const [products, banners, collections, site] = await Promise.all([getProducts(), getBanners(), getCollections(), getSiteSettings()]);
  const h = site.home;
  const hero = banners.find((b) => b.slot === 'hero'); const editorial = banners.filter((b) => b.slot !== 'hero');
  const isNew = products.filter((p) => p.isNew); const best = products.filter((p) => p.bestSeller); const feat = products.filter((p) => p.featured);
  // Pieces shown spinning in the hero: featured first, then new, best sellers, then anything else (no duplicates).
  const seen = new Set<string>(); const heroItems = [...feat, ...isNew, ...best, ...products].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).slice(0, 8)
    .map((p) => ({ slug: p.slug, name: p.name, priceKes: p.price, compareAtPrice: p.compareAtPrice, image: p.images[0] }));
  return (
    <>
      <Hero3D title={hero?.title ?? 'The new season edit'} subtitle={hero?.subtitle ?? site.tagline} cta={hero?.cta} href={hero?.href ?? '/shop'} bgImage={hero?.image} items={heroItems} />
      {h.show.newIn && <Row title={h.newInTitle} sub={`${isNew.length} new items. ${h.newInSub}`} href="/shop?flag=new" cta="Shop New In" items={isNew} />}
      {h.show.best && <Row title={h.bestTitle} sub={h.bestSub} href="/shop?flag=best" cta="Shop best sellers" items={best} />}
      {h.show.collections && collections.length > 0 && (
        <section className="mx-auto mt-12 max-w-[1400px] px-4 sm:px-6 md:mt-16"><h2 className="mb-6 text-center font-serif text-3xl">{h.collectionsTitle}</h2>
          <Slider label="Collections" itemClass="w-[72%] sm:w-[46%] lg:w-[32%]">{collections.map((c) => (
            <Link key={c.id} href={`/collections/${c.slug}`} className="group block"><div className="relative aspect-[3/4] overflow-hidden"><ProductImage src={c.image} alt={c.name} sizes="(max-width:640px) 72vw, (max-width:1024px) 46vw, 32vw" /></div><p className="mt-3 text-center font-serif text-xl">{c.name}</p><p className="text-center text-[12px] text-charcoal/60">{c.description}</p></Link>))}</Slider></section>
      )}
      {editorial.map((b) => <section key={b.id} className="mx-auto mt-12 grid max-w-[1400px] gap-6 px-4 sm:px-6 md:mt-16 md:grid-cols-2"><div className="relative aspect-[4/3] overflow-hidden"><ProductImage src={b.image} alt={b.title} sizes="(max-width:768px) 100vw, 50vw" /></div><div className="flex flex-col items-start justify-center bg-blush p-6 sm:p-10"><h2 className="font-serif text-3xl">{b.title}</h2><p className="mt-3 text-[13px]">{b.subtitle}</p><Link href={b.href} className="btn mt-6">{b.cta ?? 'Shop now'}</Link></div></section>)}
      {h.show.trending && <Row title={h.trendingTitle} sub={h.trendingSub} href="/shop" cta="Shop all" items={feat} />}
      {h.show.story && <section className="mx-auto mt-20 max-w-3xl px-6 text-center"><p className="label text-gold">{h.storyKicker}</p><h2 className="mt-3 font-serif text-3xl">{h.storyTitle}</h2><p className="mt-4 text-[13px] leading-relaxed text-charcoal/70">{h.storyBody}</p><Link href="/info/about" className="btn-outline mt-6">Our story</Link></section>}
    </>
  );
}
