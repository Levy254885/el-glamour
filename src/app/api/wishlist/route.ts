import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';
import { verifyUser } from '@/lib/auth';
export async function GET(req: Request) {
  const u = await verifyUser(req); if (!u) return NextResponse.json({ ids: [] });
  const s = await db().collection('wishlists').doc(u.uid).get();
  return NextResponse.json({ ids: s.data()?.ids ?? [] });
}
export async function POST(req: Request) {
  const u = await verifyUser(req); if (!u) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  const { productId, on } = await req.json().catch(() => ({}));
  if (typeof productId !== 'string') return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  await db().collection('wishlists').doc(u.uid).set({ ids: on ? FieldValue.arrayUnion(productId) : FieldValue.arrayRemove(productId) }, { merge: true });
  return NextResponse.json({ ok: true });
}
