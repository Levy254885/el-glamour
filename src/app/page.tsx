import Link from 'next/link';
import { getBanners, getCollections, getProducts } from '@/lib/data';
import ProductCard from '@/components/ProductCard';
import ProductImage from '@/components/ProductImage';
export const revalidate = 300;
function Row({ title, sub, href, cta, items }: { title: string; sub: string; href: string; cta: string; items: Awaited<ReturnType<typeof getProducts>> }) {
  return (
    <section className="mx-auto mt-16 grid max-w-[1400px] gap-6 px-4 md:grid-cols-[260px_1fr] md:px-6">
      <div className="self-center"><h2 className="font-serif text-4xl">{title}</h2><p className="mt-3 text-[13px] text-charcoal/70">{sub}</p><Link href={href} className="btn mt-6">{cta}</Link></div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{items.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  );
}
export default async function Home() {
  const [products, banners, collections] = await Promise.all([getProducts(), getBanners(), getCollections()]);
  const hero = banners.find((b) => b.slot === 'hero'); const editorial = banners.filter((b) => b.slot !== 'hero');
  const isNew = products.filter((p) => p.isNew); const best = products.filter((p) => p.bestSeller); const feat = products.filter((p) => p.featured);
  return (
    <>
      {hero && (
        <section className="mx-auto mt-6 grid max-w-[1400px] items-center gap-6 px-4 md:grid-cols-[1.4fr_1fr] md:px-6">
          <Link href={hero.href} className="relative block aspect-[4/3] overflow-hidden"><ProductImage src={hero.image} alt={hero.title} sizes="(max-width:768px) 100vw, 60vw" priority /></Link>
          <div className="md:pl-16"><h1 className="font-serif text-3xl md:text-4xl">{hero.title}</h1><p className="mt-3 max-w-xs text-[13px]">{hero.subtitle}</p><Link href={hero.href} className="mt-4 inline-block border-b border-charcoal text-[13px]">{hero.cta}</Link></div>
        </section>
      )}
      <Row title="New In" sub={`${isNew.length} new items. Stay ahead of the style curve with our latest arrivals.`} href="/shop?flag=new" cta="Shop New In" items={isNew} />
      <Row title="Best sellers" sub="The pieces our customers return to again and again." href="/shop?flag=best" cta="Shop best sellers" items={best} />
      <section className="mx-auto mt-16 max-w-[1400px] px-4 md:px-6"><h2 className="mb-6 text-center font-serif text-3xl">Featured collections</h2>
        <div className="grid gap-4 md:grid-cols-3">{collections.map((c) => <Link key={c.id} href={`/collections/${c.slug}`} className="group block"><div className="relative aspect-[3/4] overflow-hidden"><ProductImage src={c.image} alt={c.name} sizes="33vw" /></div><p className="mt-3 text-center font-serif text-xl">{c.name}</p><p className="text-center text-[12px] text-charcoal/60">{c.description}</p></Link>)}</div></section>
      {editorial.map((b) => <section key={b.id} className="mx-auto mt-16 grid max-w-[1400px] gap-6 px-4 md:grid-cols-2 md:px-6"><div className="relative aspect-[4/3] overflow-hidden"><ProductImage src={b.image} alt={b.title} sizes="50vw" /></div><div className="flex flex-col items-start justify-center bg-blush p-10"><h2 className="font-serif text-3xl">{b.title}</h2><p className="mt-3 text-[13px]">{b.subtitle}</p><Link href={b.href} className="btn mt-6">{b.cta ?? 'Shop now'}</Link></div></section>)}
      <Row title="Trending now" sub="Hand-picked favourites from the ELEG LAMOUR edit." href="/shop" cta="Shop all" items={feat} />
      <section className="mx-auto mt-20 max-w-3xl px-6 text-center"><p className="label text-gold">Pieces of Eleglamour</p><h2 className="mt-3 font-serif text-3xl">Elegance meets glamour in every piece</h2><p className="mt-4 text-[13px] leading-relaxed text-charcoal/70">ELEG LAMOUR curates women’s fashion for the modern wardrobe — from pieces we hold in our own stock to special finds we source to order, delivered to Kenya and around the world.</p><Link href="/info/about" className="btn-outline mt-6">Our story</Link></section>
    </>
  );
}
