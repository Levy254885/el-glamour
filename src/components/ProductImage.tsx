import Image from 'next/image';
// `src` is a Cloudinary public ID (or a full image URL). Sizing/format is handled by the loader in src/lib/image-loader.ts.
export default function ProductImage({ src, alt, sizes = '(max-width:768px) 50vw, 25vw', priority = false }: { src?: string; alt: string; sizes?: string; priority?: boolean }) {
  const usable = Boolean(src) && (/^(https?:)?\/\//.test(src!) || Boolean(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME));
  if (!usable) return <div role="img" aria-label={alt} className="ph flex h-full w-full items-end p-3 text-[10px] uppercase tracking-nap text-charcoal/50">Demo image</div>;
  return <Image src={src!} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />;
}
