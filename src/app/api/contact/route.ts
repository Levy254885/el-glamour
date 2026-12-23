import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, adminConfigured } from '@/lib/firebase-admin';
import { rateLimitShared, tooMany } from '@/lib/rate-limit';
import { sendEmail, templates } from '@/lib/email';
export async function POST(req: Request) {
  const rl = await rateLimitShared(req, 'contact', 5, 600);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const p = z.object({ name: z.string().min(2).max(100), email: z.string().email(), message: z.string().min(5).max(2000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Please complete all fields' }, { status: 400 });
  if (!adminConfigured) return NextResponse.json({ error: 'Backend not configured' }, { status: 503 });
  await db().collection('contact_messages').add({ ...p.data, at: Date.now(), read: false });
  await sendEmail(p.data.email, templates.contactAck(p.data.name));
  return NextResponse.json({ ok: true });
}
