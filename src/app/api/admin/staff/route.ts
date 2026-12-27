import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminAuth, db } from '@/lib/firebase-admin';
import { audit, requireAdmin } from '@/lib/auth';
import { rateLimitShared, tooMany } from '@/lib/rate-limit';

const PERMS = ['products', 'orders', 'inventory', 'procurement', 'content', 'settings', 'customers'] as const;
async function ownerOnly(req: Request) { const a = await requireAdmin(req); return a && a.role === 'owner' ? a : null; }
const create = z.object({ email: z.string().trim().email(), password: z.string().min(8).max(72), name: z.string().trim().max(80).optional(), role: z.enum(['manager', 'staff']), permissions: z.array(z.enum(PERMS)).default([]) });
const patch = z.object({ uid: z.string().min(1), role: z.enum(['manager', 'staff']).optional(), permissions: z.array(z.enum(PERMS)).optional(), active: z.boolean().optional(), newPassword: z.string().min(8).max(72).optional() });

export async function GET(req: Request) {
  if (!(await ownerOnly(req))) return NextResponse.json({ error: 'Only the owner can manage staff' }, { status: 403 });
  const s = await db().collection('admin_users').get();
  return NextResponse.json(s.docs.map((d) => ({ id: d.id, ...d.data() })));
}
export async function POST(req: Request) {
  const actor = await ownerOnly(req);
  if (!actor) return NextResponse.json({ error: 'Only the owner can manage staff' }, { status: 403 });
  const rl = await rateLimitShared(req, 'staff-create', 10, 600);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const p = create.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Enter a valid email and a password of at least 8 characters' }, { status: 400 });
  try {
    const u = await adminAuth().createUser({ email: p.data.email, password: p.data.password, displayName: p.data.name || undefined });
    await db().collection('admin_users').doc(u.uid).set({ uid: u.uid, email: p.data.email, name: p.data.name ?? '', role: p.data.role, permissions: p.data.role === 'manager' ? [] : p.data.permissions, active: true, createdByAdmin: true, createdBy: actor.uid, createdAt: Date.now() });
    await audit(actor, 'staff:create', u.uid, { email: p.data.email, role: p.data.role, permissions: p.data.permissions });
    return NextResponse.json({ ok: true, uid: u.uid });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/email-already-exists') return NextResponse.json({ error: 'That email already has an account. Use a different email for the staff login.' }, { status: 409 });
    return NextResponse.json({ error: 'Could not create the account' }, { status: 500 });
  }
}
export async function PATCH(req: Request) {
  const actor = await ownerOnly(req);
  if (!actor) return NextResponse.json({ error: 'Only the owner can manage staff' }, { status: 403 });
  const p = patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const { uid, newPassword, ...rest } = p.data;
  const ref = db().collection('admin_users').doc(uid); const s = await ref.get();
  if (!s.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (s.data()!.role === 'owner') return NextResponse.json({ error: 'Owner accounts cannot be edited here' }, { status: 403 });
  if (Object.keys(rest).length) await ref.update({ ...rest, updatedAt: Date.now() });
  if (rest.active !== undefined) { await adminAuth().updateUser(uid, { disabled: !rest.active }); if (!rest.active) await adminAuth().revokeRefreshTokens(uid); }
  if (newPassword) { await adminAuth().updateUser(uid, { password: newPassword }); await adminAuth().revokeRefreshTokens(uid); }
  await audit(actor, 'staff:update', uid, { ...rest, passwordReset: !!newPassword });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: Request) {
  const actor = await ownerOnly(req);
  if (!actor) return NextResponse.json({ error: 'Only the owner can manage staff' }, { status: 403 });
  const uid = new URL(req.url).searchParams.get('uid');
  if (!uid) return NextResponse.json({ error: 'Missing uid' }, { status: 400 });
  const ref = db().collection('admin_users').doc(uid); const s = await ref.get(); const d = s.data();
  if (!d) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (d.role === 'owner') return NextResponse.json({ error: 'Owner accounts cannot be removed here' }, { status: 403 });
  await ref.delete();
  if (d.createdByAdmin) await adminAuth().deleteUser(uid).catch(() => {}); else await adminAuth().revokeRefreshTokens(uid).catch(() => {});
  await audit(actor, 'staff:remove', uid, { email: d.email });
  return NextResponse.json({ ok: true });
}
