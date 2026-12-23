// Service-account OAuth2 for Google REST APIs using only fetch + WebCrypto (runs on Cloudflare Workers).
const SCOPE = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export const projectId = () => process.env.FIREBASE_ADMIN_PROJECT_ID!.trim();
export const b64url = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const utf8 = (s: string) => new TextEncoder().encode(s);

// Only the finished token is cached: Workers cannot share an in-flight request between requests.
let cached: { token: string; expires: number } | null = null;

export async function accessToken(): Promise<string> {
  if (cached && Date.now() < cached.expires) return cached.token;
  // Tolerate keys pasted with wrapping quotes or literal "\n" sequences.
  const pem = process.env.FIREBASE_ADMIN_PRIVATE_KEY!.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const part = (o: object) => b64url(utf8(JSON.stringify(o)));
  const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: process.env.FIREBASE_ADMIN_CLIENT_EMAIL!.trim(), scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, utf8(unsigned)));
  const res = await fetch(TOKEN_URL, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64url(sig)}` }).toString() });
  if (!res.ok) throw new Error(`Google sign-in for the service account failed (${res.status}): ${await res.text()}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, expires: Date.now() + (j.expires_in - 60) * 1000 };
  return j.access_token;
}

export async function googlePost(url: string, body: unknown): Promise<Response> {
  return fetch(url, { method: 'POST', cache: 'no-store', headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}
