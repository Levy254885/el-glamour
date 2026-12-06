import { NextResponse } from 'next/server';
import { adminConfigured, db } from '@/lib/firebase-admin';
import { verifyUser } from '@/lib/auth';
import { sendEmail, templates } from '@/lib/email';
// Records the customer in Firestore on sign-in (so they appear under Customers) and sends the welcome email once.
export async function POST(req: Request) {
  if (!adminConfigured) return NextResponse.json({ ok: false });
  const t = await verifyUser(req); if (!t) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const ref = db().collection('users').doc(t.uid); const s = await ref.get();
  await ref.set({ uid: t.uid, email: t.email ?? null, name: t.name ?? s.data()?.name ?? '', lastSeen: Date.now(), ...(s.exists ? {} : { createdAt: Date.now() }) }, { merge: true });
  if (!s.exists && t.email) await sendEmail(t.email, templates.welcome(t.name ?? 'there'));
  return NextResponse.json({ ok: true });
}
