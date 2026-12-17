import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { audit, requireAdmin, type Permission } from '@/lib/auth';
import { revalidatePath, revalidateTag } from 'next/cache';
import { DEFAULT_PAGES } from '@/lib/default-pages';
import { demoBanners, demoCategories, demoCollections } from '@/lib/demo-data';

// Whitelist of admin-editable collections and the permission each requires.
const RESOURCES: Record<string, Permission> = {
  products: 'products', pages: 'content', categories: 'products', collections: 'content', banners: 'content', coupons: 'settings',
  suppliers: 'procurement', procurement: 'procurement', shipping_zones: 'settings', reviews: 'content',
  newsletter_subscribers: 'customers', contact_messages: 'customers', admin_users: 'staff', store_settings: 'settings',
  inventory: 'inventory', inventory_movements: 'inventory', admin_logs: 'staff', users: 'customers', orders: 'orders', payments: 'orders',
};
const READ_ONLY = new Set(['admin_logs', 'inventory_movements', 'payments', 'orders']);
type Ctx = { params: Promise<{ name: string }> };
// Sample content shown on a fresh site. Listed here so it can be edited; saved to the database (all together) the first time any one is edited.
const SEEDS: Record<string, Array<Record<string, any>>> = { collections: demoCollections, categories: demoCategories, banners: demoBanners };

async function getImpl(req: Request, { params }: Ctx) {
  const { name } = await params; const perm = RESOURCES[name];
  if (!perm) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!(await requireAdmin(req, perm))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const s = await db().collection(name).orderBy('__name__').limit(300).get();
  const rows: Array<Record<string, unknown>> = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (SEEDS[name] && rows.length === 0) SEEDS[name].forEach((x) => rows.push({ ...x, isDefault: true }));
  if (name === 'pages') Object.entries(DEFAULT_PAGES).forEach(([slug, p]) => { if (!rows.some((r) => r.id === slug)) rows.push({ id: slug, slug, title: p.title, body: p.body.join('\n\n'), isDefault: true }); });
  return NextResponse.json(rows);
}
async function putImpl(req: Request, { params }: Ctx) {
  const { name } = await params; const perm = RESOURCES[name];
  if (!perm || READ_ONLY.has(name)) return NextResponse.json({ error: 'Not allowed' }, { status: 405 });
  const actor = await requireAdmin(req, perm);
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id, data } = await req.json().catch(() => ({}));
  if (!data || typeof data !== 'object' || typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(id)) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  delete data.id; delete data.isDefault;
  if (name === 'admin_users' && actor.role !== 'owner') return NextResponse.json({ error: 'Only owners manage staff' }, { status: 403 });
  if (name === 'products') {
    // Maintain inventory docs for stocked variants without overwriting live quantities.
    const variants = Array.isArray(data.variants) ? data.variants : [];
    for (const v of variants) if (data.fulfilment === 'stocked' && v.sku) {
      const ref = db().collection('inventory').doc(v.sku); const s = await ref.get();
      if (!s.exists) await ref.set({ sku: v.sku, productId: id, onHand: 0, reserved: 0, lowStockThreshold: 2 });
    }
    data.updatedAt = Date.now(); if (!data.createdAt) data.createdAt = Date.now();
  }
  if (SEEDS[name]) {
    const probe = await db().collection(name).limit(1).get();
    if (probe.empty) { const batch = db().batch(); SEEDS[name].forEach((x) => { const { id: sid, ...rest } = x; if (sid !== id) batch.set(db().collection(name).doc(sid), rest); }); await batch.commit(); }
  }
  await db().collection(name).doc(id).set(data, { merge: false });
  await audit(actor, `update:${name}`, id);
  revalidatePath('/', 'layout'); revalidateTag('catalog');
  return NextResponse.json({ ok: true });
}
async function deleteImpl(req: Request, { params }: Ctx) {
  const { name } = await params; const perm = RESOURCES[name];
  if (!perm || READ_ONLY.has(name)) return NextResponse.json({ error: 'Not allowed' }, { status: 405 });
  const actor = await requireAdmin(req, perm);
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  if (name === 'products') await db().collection('products').doc(id).update({ status: 'archived' }); // archive, never hard-delete
  else await db().collection(name).doc(id).delete();
  await audit(actor, `delete:${name}`, id);
  revalidatePath('/', 'layout'); revalidateTag('catalog');
  return NextResponse.json({ ok: true });
}

// Any unexpected failure becomes a readable JSON error (the admin screen shows it) instead of a blank "server error".
const safe = (fn: (req: Request, ctx: Ctx) => Promise<Response>) => async (req: Request, ctx: Ctx) => {
  try { return await fn(req, ctx); } catch (e) { console.error('[admin/resource]', (e as Error).message); return NextResponse.json({ error: (e as Error).message || 'Server error' }, { status: 500 }); }
};
export const GET = safe(getImpl);
export const PUT = safe(putImpl);
export const DELETE = safe(deleteImpl);
