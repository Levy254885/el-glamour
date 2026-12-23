import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { adminConfigured, db } from './firebase-admin';
import { clientIpFromHeaders, hit, purge, type Bucket } from './limiter';

export const clientIp = (req: Request) => clientIpFromHeaders((n) => req.headers.get(n));
const mem = new Map<string, Bucket>();

/** Quick per-instance limiter (fine for low-risk routes). Returns true when the request may proceed. */
export function rateLimit(req: Request, key: string, max = 10, windowMs = 60_000): boolean {
  const ip = clientIp(req); if (!ip) return true;
  purge(mem); return hit(mem, `${key}:${ip}`, max, windowMs).allowed;
}

/**
 * Strict limiter for sensitive routes (checkout, payment retry, signup/contact forms, staff creation). Counts are kept in Firestore so they hold
 * across every serverless instance. A quick in-memory check runs first so bursts never even reach the database. If Firestore is unreachable it
 * fails open (the shop keeps working) — the global middleware limit and Vercel's firewall still apply.
 */
export async function rateLimitShared(req: Request, bucket: string, max: number, windowSec: number): Promise<{ ok: boolean; retryAfter: number }> {
  const ip = clientIp(req); if (!ip) return { ok: true, retryAfter: 0 };
  purge(mem); const quick = hit(mem, `${bucket}:${ip}`, max, windowSec * 1000);
  if (!quick.allowed) return { ok: false, retryAfter: quick.retryAfter };
  if (!adminConfigured) return { ok: true, retryAfter: 0 };
  try {
    const win = Math.floor(Date.now() / (windowSec * 1000));
    const id = `${bucket}_${createHash('sha256').update(ip).digest('hex').slice(0, 24)}_${win}`; // IP is stored hashed, never raw
    const ref = db().collection('rate_limits').doc(id);
    const n = await db().runTransaction(async (tx) => { const s = await tx.get(ref); const c = ((s.data()?.count as number) ?? 0) + 1; tx.set(ref, { bucket, count: c, expiresAt: (win + 2) * windowSec * 1000 }); return c; });
    return { ok: n <= max, retryAfter: Math.max(1, windowSec - (Math.floor(Date.now() / 1000) % windowSec)) };
  } catch (e) { console.error('[rate-limit] shared counter unavailable, allowing request:', (e as Error).message); return { ok: true, retryAfter: 0 }; }
}

export const tooMany = (retryAfter: number) => NextResponse.json({ error: 'Too many attempts. Please wait a moment and try again.' }, { status: 429, headers: { 'Retry-After': String(retryAfter || 60) } });
