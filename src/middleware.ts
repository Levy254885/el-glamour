import { NextResponse, type NextRequest } from 'next/server';
import { clientIpFromHeaders, hit, purge, type Bucket } from './lib/limiter';

// Global per-visitor limit on every page and API route (best-effort: counters live in each Edge instance; the strict, shared limits are in the sensitive routes themselves).
// Webhooks and cron are exempt — they are protected by signature / secret instead. Tune with RATE_LIMIT_* env vars; RATE_LIMIT_ENABLED=false turns it off.
const WINDOW_MS = 60_000;
const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };
const store = new Map<string, Bucket>();

export function middleware(req: NextRequest) {
  if (process.env.RATE_LIMIT_ENABLED === 'false') return NextResponse.next();
  const path = req.nextUrl.pathname;
  if (path.startsWith('/api/webhooks/') || path.startsWith('/api/cron/')) return NextResponse.next();
  if (req.headers.get('next-router-prefetch') || req.headers.get('purpose') === 'prefetch') return NextResponse.next(); // background link prefetches are not user abuse

  const ip = clientIpFromHeaders((n) => req.headers.get(n));
  if (!ip) return NextResponse.next(); // never lump unknown visitors into one shared bucket

  const kind = path.startsWith('/api/admin/') ? 'admin' : path.startsWith('/api/') ? 'api' : 'page';
  const max = kind === 'admin' ? num(process.env.RATE_LIMIT_ADMIN_PER_MIN, 400) : kind === 'api' ? num(process.env.RATE_LIMIT_API_PER_MIN, 120) : num(process.env.RATE_LIMIT_PAGE_PER_MIN, 300);
  const now = Date.now(); purge(store, now);
  const r = hit(store, `${kind}:${ip}`, max, WINDOW_MS, now);
  const headers = { 'X-RateLimit-Limit': String(r.limit), 'X-RateLimit-Remaining': String(r.remaining), 'X-RateLimit-Reset': String(r.retryAfter) };

  if (!r.allowed) {
    const h = { ...headers, 'Retry-After': String(r.retryAfter), 'Cache-Control': 'no-store' };
    if (kind !== 'page') return NextResponse.json({ error: 'Too many requests. Please slow down and try again shortly.' }, { status: 429, headers: h });
    return new NextResponse('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Too many requests</title><body style="font-family:sans-serif;text-align:center;padding:4rem 1rem"><h1 style="font-weight:400">Please slow down</h1><p>We received a lot of requests from your connection. Try again in a minute.</p></body>', { status: 429, headers: { ...h, 'Content-Type': 'text/html; charset=utf-8' } });
  }
  const res = NextResponse.next(); Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v)); return res;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|css|js|map|woff2?)$).*)'] };
