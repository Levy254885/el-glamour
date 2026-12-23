// Pure rate-limiting helpers (no framework imports) shared by middleware.ts (Edge) and lib/rate-limit.ts (Node), and unit-tested.
export interface Bucket { n: number; reset: number }
export interface LimitResult { allowed: boolean; limit: number; remaining: number; retryAfter: number }

/** Fixed-window counter. Counts this hit and reports whether it is still within `max` for the current window. */
export function hit(store: Map<string, Bucket>, key: string, max: number, windowMs: number, now = Date.now()): LimitResult {
  let b = store.get(key);
  if (!b || b.reset <= now) { b = { n: 0, reset: now + windowMs }; store.set(key, b); }
  b.n += 1;
  return { allowed: b.n <= max, limit: max, remaining: Math.max(0, max - b.n), retryAfter: Math.max(1, Math.ceil((b.reset - now) / 1000)) };
}

/** Keeps memory bounded: drop expired windows, and if still too big drop the oldest half. */
export function purge(store: Map<string, Bucket>, now = Date.now(), maxSize = 10_000) {
  if (store.size <= maxSize) return;
  for (const [k, b] of store) if (b.reset <= now) store.delete(k);
  if (store.size > maxSize) { let drop = store.size - Math.floor(maxSize / 2); for (const k of store.keys()) { if (drop-- <= 0) break; store.delete(k); } }
}

const V4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
/** One key per visitor: IPv4 as-is (port stripped); IPv6 collapsed to its /64 so rotating addresses inside one network share a bucket. Null if not an IP. */
export function normalizeIp(raw: string | null | undefined): string | null {
  let ip = (raw ?? '').trim().replace(/^\[|\]$/g, ''); if (!ip) return null;
  const mapped = ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i); if (mapped) ip = mapped[1];
  const withPort = ip.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/); if (withPort) ip = withPort[1];
  if (V4.test(ip)) return ip.split('.').every((o) => Number(o) <= 255) ? ip : null;
  if (!ip.includes(':') || !/^[0-9a-f:]+$/i.test(ip) || (ip.match(/::/g) ?? []).length > 1) return null;
  let parts: string[];
  if (ip.includes('::')) { const [h, t] = ip.split('::'); const hs = h ? h.split(':') : []; const ts = t ? t.split(':') : []; parts = [...hs, ...Array(Math.max(0, 8 - hs.length - ts.length)).fill('0'), ...ts]; }
  else parts = ip.split(':');
  if (parts.length !== 8) return null;
  return `${parts.slice(0, 4).map((p) => p.toLowerCase().replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** Set by the platform from the real connection. Order: cf-connecting-ip (Cloudflare), x-real-ip, x-vercel-forwarded-for, first x-forwarded-for entry. */
export function clientIpFromHeaders(get: (name: string) => string | null): string | null {
  return normalizeIp(get('cf-connecting-ip')) ?? normalizeIp(get('x-real-ip')) ?? normalizeIp(get('x-vercel-forwarded-for')?.split(',')[0]) ?? normalizeIp(get('x-forwarded-for')?.split(',')[0]);
}
