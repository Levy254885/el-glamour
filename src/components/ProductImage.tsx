import Image from 'next/image';
import { cld } from '@/lib/cloudinary';
export default function ProductImage({ src, alt, sizes = '(max-width:768px) 50vw, 25vw', priority = false }: { src?: string; alt: string; sizes?: string; priority?: boolean }) {
  const url = cld(src, 900);
  if (!url) return <div role="img" aria-label={alt} className="ph flex h-full w-full items-end p-3 text-[10px] uppercase tracking-nap text-charcoal/50">Demo image</div>;
  return <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />;
}
