import { adminAuth, db, adminConfigured } from './firebase-admin';
export type Permission = 'products' | 'orders' | 'inventory' | 'procurement' | 'content' | 'settings' | 'customers' | 'staff';
export interface Actor { uid: string; email?: string; role: 'owner' | 'manager' | 'staff'; permissions: Permission[] }

export async function verifyUser(req: Request) {
  if (!adminConfigured) return null;
  const h = req.headers.get('authorization');
  if (!h?.startsWith('Bearer ')) return null;
  try { return await adminAuth().verifyIdToken(h.slice(7)); } catch { return null; }
}
/** Server-side admin authorisation. Source of truth is admin_users/{uid}, never the client. */
export async function requireAdmin(req: Request, perm?: Permission): Promise<Actor | null> {
  const t = await verifyUser(req);
  if (!t) return null;
  const snap = await db().collection('admin_users').doc(t.uid).get();
  const d = snap.data();
  if (!snap.exists || d?.active === false) return null;
  const actor: Actor = { uid: t.uid, email: t.email, role: d!.role, permissions: d!.permissions ?? [] };
  if (perm && actor.role !== 'owner' && actor.role !== 'manager' && !actor.permissions.includes(perm)) return null;
  return actor;
}
export async function audit(actor: Actor, action: string, target: string, meta: Record<string, unknown> = {}) {
  await db().collection('admin_logs').add({ uid: actor.uid, email: actor.email ?? null, action, target, meta, at: Date.now() });
}
