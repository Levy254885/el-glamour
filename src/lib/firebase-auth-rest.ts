// The subset of the firebase-admin Auth API this app uses: ID token checks via WebCrypto, user management via Identity Toolkit REST.
import { fromB64url, googlePost, projectId } from './google-auth';

const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
type Jwk = JsonWebKey & { kid: string };
let keys: { list: Jwk[]; expires: number } | null = null;

async function publicKey(kid: string) {
  if (!keys || Date.now() > keys.expires || !keys.list.some((k) => k.kid === kid)) {
    const res = await fetch(KEYS_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Could not load Firebase public keys (${res.status})`);
    const maxAge = Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] ?? 3600);
    keys = { list: ((await res.json()) as { keys: Jwk[] }).keys, expires: Date.now() + maxAge * 1000 };
  }
  const jwk = keys.list.find((k) => k.kid === kid);
  if (!jwk) throw new Error('Unknown token signing key');
  return crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}

export interface DecodedIdToken { uid: string; sub: string; email?: string; name?: string; [claim: string]: unknown }

async function verifyIdToken(token: string): Promise<DecodedIdToken> {
  const [h, p, s, extra] = token.split('.');
  if (!h || !p || !s || extra !== undefined) throw new Error('Malformed token');
  const json = (part: string) => JSON.parse(new TextDecoder().decode(fromB64url(part)));
  const header = json(h); const claims = json(p); const now = Math.floor(Date.now() / 1000); const project = projectId();
  if (header.alg !== 'RS256') throw new Error('Unexpected token algorithm');
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', await publicKey(header.kid), fromB64url(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw new Error('Bad token signature');
  if (claims.aud !== project || claims.iss !== `https://securetoken.google.com/${project}`) throw new Error('Token is for a different Firebase project');
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) throw new Error('Token has no user');
  if (!(claims.exp > now) || !(claims.iat <= now + 300)) throw new Error('Token expired or not yet valid');
  return { ...claims, uid: claims.sub };
}

async function accounts(action: string, body: object): Promise<{ localId: string }> {
  const res = await googlePost(`https://identitytoolkit.googleapis.com/v1/projects/${projectId()}/accounts${action}`, body);
  const j = (await res.json()) as { localId: string; error?: { message?: string } };
  if (!res.ok) {
    const message = j.error?.message ?? `HTTP ${res.status}`;
    throw Object.assign(new Error(message), { code: /EMAIL_EXISTS|DUPLICATE_EMAIL/.test(message) ? 'auth/email-already-exists' : 'auth/internal-error' });
  }
  return j;
}

export const authClient = {
  verifyIdToken,
  async createUser(u: { email: string; password: string; displayName?: string }) { return { uid: (await accounts('', u)).localId }; },
  async updateUser(uid: string, u: { disabled?: boolean; password?: string }) { await accounts(':update', { localId: uid, ...(u.disabled !== undefined ? { disableUser: u.disabled } : {}), ...(u.password ? { password: u.password } : {}) }); },
  async revokeRefreshTokens(uid: string) { await accounts(':update', { localId: uid, validSince: String(Math.floor(Date.now() / 1000)) }); },
  async deleteUser(uid: string) { await accounts(':delete', { localId: uid }); },
};
