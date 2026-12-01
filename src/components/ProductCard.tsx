import Link from 'next/link';
import type { Product } from '@/lib/types';
import ProductImage from './ProductImage';
import Price from './Price';
import WishButton from './WishButton';
export default function ProductCard({ p }: { p: Product }) {
  const colors = [...new Map(p.variants.map((v) => [v.color, v.colorHex])).entries()];
  return (
    <div className="group relative">
      <Link href={`/product/${p.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-ivory"><ProductImage src={p.images[0]} alt={p.name} /></div>
        <div className="pt-3 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-nap">ELEG LAMOUR</p>
          <p className="mt-1 text-[13px] text-charcoal/80">{p.name}</p>
          <Price kes={p.price} compare={p.compareAtPrice} className="mt-1 block text-[13px]" />
          {p.fulfilment === 'sourced' && <p className="mt-1 text-[10px] uppercase tracking-nap text-gold">Sourced to order</p>}
          {colors.length > 1 && <div className="mt-2 flex justify-center gap-1.5">{colors.map(([c, h]) => <span key={c} title={c} className="h-2.5 w-2.5 rounded-full border border-charcoal/20" style={{ background: h ?? '#ccc' }} />)}</div>}
        </div>
      </Link>
      <div className="absolute right-2 top-2"><WishButton id={p.id} /></div>
    </div>
  );
}
