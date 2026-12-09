import { authHeader } from './firebase-client';
/** Uploads one image straight to Cloudinary using a server-signed request. Returns the Cloudinary public ID. */
export async function uploadImage(file: File, kind = 'products'): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file');
  if (file.size > 10 * 1024 * 1024) throw new Error('Each image must be under 10 MB');
  const s = await fetch('/api/cloudinary/sign', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ kind }) }).then((r) => r.json());
  if (!s.signature) throw new Error(s.error ?? 'Image upload is not set up yet (Cloudinary keys missing)');
  const fd = new FormData(); fd.append('file', file); fd.append('api_key', s.apiKey); fd.append('timestamp', String(s.timestamp)); fd.append('signature', s.signature); fd.append('folder', s.folder); fd.append('allowed_formats', s.allowed_formats);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${s.cloud}/image/upload`, { method: 'POST', body: fd }).then((x) => x.json());
  if (!r.public_id) throw new Error(r.error?.message ?? 'Upload failed');
  return r.public_id as string;
}
