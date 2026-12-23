import { createHash } from 'crypto';
/** Server-generated signature for direct browser uploads. API secret never leaves the server. */
export function signUpload(folder: string) {
  const secret = process.env.CLOUDINARY_API_SECRET, apiKey = process.env.CLOUDINARY_API_KEY, cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!secret || !apiKey || !cloud) return null;
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `allowed_formats=jpg,jpeg,png,webp,avif&folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash('sha1').update(toSign + secret).digest('hex');
  return { signature, timestamp, apiKey, cloud, folder, allowed_formats: 'jpg,jpeg,png,webp,avif' };
}
export function cld(idOrUrl: string | undefined, w = 800) {
  if (!idOrUrl) return undefined;
  if (idOrUrl.startsWith('http')) return idOrUrl;
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  return cloud ? `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,c_fill,ar_4:5,w_${w}/${idOrUrl}` : undefined;
}
