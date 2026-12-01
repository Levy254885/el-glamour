// Best-effort in-memory limiter (per server instance). For stricter limits use Upstash/Redis in production.
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(req: Request, key: string, max = 10, windowMs = 60_000): boolean {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const k = `${key}:${ip}`; const now = Date.now(); const h = hits.get(k);
  if (!h || h.reset < now) { hits.set(k, { n: 1, reset: now + windowMs }); return true; }
  h.n += 1; return h.n <= max;
}
