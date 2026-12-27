// Custom next/image loader (set in next.config.mjs). Cloudinary resizes/optimises at its CDN, so Next's own image optimizer is skipped.
export default function cloudinaryLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  if (/^(https?:)?\/\//.test(src) || src.startsWith('/') || src.startsWith('data:')) return src; // already a full URL
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!cloud) return src;
  return `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_${quality ?? 'auto'},c_limit,w_${width}/${src}`;
}
