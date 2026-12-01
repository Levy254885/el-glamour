import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, adminConfigured } from '@/lib/firebase-admin';
import { rateLimit } from '@/lib/rate-limit';
export async function POST(req: Request) {
  if (!rateLimit(req, 'news', 5)) return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  const p = z.object({ email: z.string().email() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Enter a valid email' }, { status: 400 });
  if (!adminConfigured) return NextResponse.json({ error: 'Backend not configured' }, { status: 503 });
  await db().collection('newsletter_subscribers').doc(p.data.email.toLowerCase()).set({ email: p.data.email.toLowerCase(), at: Date.now() }, { merge: true });
  return NextResponse.json({ ok: true });
}
