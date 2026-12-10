import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/firebase-admin';
import { audit, requireAdmin } from '@/lib/auth';

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const body = z.object({
  id: z.string().max(80).optional(), name: z.string().trim().min(2).max(120), description: z.string().max(4000).default(''),
  price: z.number().positive().max(10_000_000), compareAtPrice: z.number().positive().max(10_000_000).nullish(),
  category: z.string().max(60).default(''), collections: z.array(z.string().max(60)).max(20).default([]), images: z.array(z.string().max(300)).max(12).default([]),
  sizes: z.array(z.string().trim().min(1).max(12)).min(1).max(15), colors: z.array(z.object({ name: z.string().trim().min(1).max(30), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#cccccc') })).min(1).max(12),
  fulfilment: z.enum(['stocked', 'sourced']), sourcing: z.object({ minDays: z.number().int().min(0).max(120), maxDays: z.number().int().min(0).max(120), note: z.string().max(200).optional() }).optional(),
  stock: z.array(z.object({ color: z.string(), size: z.string(), qty: z.number().int().min(0).max(1_000_000) })).default([]),
  published: z.boolean(), featured: z.boolean().default(false), isNew: z.boolean().default(false), bestSeller: z.boolean().default(false),
});

export async function GET(req: Request) {
  if (!(await requireAdmin(req, 'products'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const f = db(); const id = new URL(req.url).searchParams.get('id');
  if (id) {
    const s = await f.collection('products').doc(id).get(); if (!s.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const p = { id: s.id, ...s.data() } as Record<string, any>;
    const skus: string[] = (p.variants ?? []).map((v: any) => v.sku);
    const snaps = await Promise.all(skus.map((k) => f.collection('inventory').doc(k).get()));
    const inventory: Record<string, { onHand: number; reserved: number }> = {};
    snaps.forEach((x, i) => { const d = x.data(); inventory[skus[i]] = { onHand: d?.onHand ?? 0, reserved: d?.reserved ?? 0 }; });
    return NextResponse.json({ product: p, inventory });
  }
  const [ps, inv] = await Promise.all([f.collection('products').limit(500).get(), f.collection('inventory').get()]);
  const stock: Record<string, number> = {};
  inv.docs.forEach((d) => { const x = d.data(); stock[x.productId] = (stock[x.productId] ?? 0) + Math.max(0, (x.onHand ?? 0) - (x.reserved ?? 0)); });
  const rows = ps.docs.map((d) => { const p = d.data(); return { id: d.id, name: p.name, price: p.price, status: p.status, category: p.category, fulfilment: p.fulfilment, image: p.images?.[0] ?? null, variants: (p.variants ?? []).length, stock: p.fulfilment === 'stocked' ? stock[d.id] ?? 0 : null, updatedAt: p.updatedAt ?? p.createdAt ?? 0 }; });
  return NextResponse.json(rows.filter((r) => r.status !== 'archived').sort((a, b) => b.updatedAt - a.updatedAt));
}

export async function PUT(req: Request) {
  const actor = await requireAdmin(req, 'products');
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) { const i = parsed.error.issues[0]; return NextResponse.json({ error: `Please check "${i?.path.join('.') || 'form'}": ${i?.message ?? 'invalid'}` }, { status: 400 }); }
  const d = parsed.data; const f = db();
  if (new Set(d.colors.map((c) => c.name.toLowerCase())).size !== d.colors.length) return NextResponse.json({ error: 'Each colour name must be different' }, { status: 400 });
  if (new Set(d.sizes.map((s) => s.toLowerCase())).size !== d.sizes.length) return NextResponse.json({ error: 'Each size must be different' }, { status: 400 });

  let id = d.id; let existing: Record<string, any> | null = null;
  if (id) { const s = await f.collection('products').doc(id).get(); if (!s.exists) return NextResponse.json({ error: 'Product not found' }, { status: 404 }); existing = s.data() as Record<string, any>; }
  else { const base = slugify(d.name) || 'product'; id = base; let n = 2; while ((await f.collection('products').doc(id).get()).exists) id = `${base}-${n++}`; }
  const productId = id as string;

  // Build variants (one per colour × size). Existing SKUs are kept so stock history stays attached.
  const prev = new Map<string, string>(); (existing?.variants ?? []).forEach((v: any) => prev.set(`${v.color}|${v.size}`, v.sku));
  const used = new Set<string>(prev.values()); const prefix = productId.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 10) || 'P';
  const variants: Array<{ sku: string; size: string; color: string; colorHex: string }> = [];
  for (const c of d.colors) for (const s of d.sizes) {
    let sku = prev.get(`${c.name}|${s}`);
    if (!sku) {
      const base = `${prefix}-${c.name.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 3) || 'X'}-${s.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6) || 'X'}`;
      sku = base; let n = 2;
      for (;;) { const inv = used.has(sku) ? true : (await f.collection('inventory').doc(sku).get()).exists; if (!inv) break; sku = `${base}-${n++}`; }
      used.add(sku);
    }
    variants.push({ sku, size: s, color: c.name, colorHex: c.hex });
  }

  // Stock (stocked products only). Never lets stock drop below what is already reserved by open orders.
  if (d.fulfilment === 'stocked') {
    const want = new Map(d.stock.map((x) => [`${x.color}|${x.size}`, x.qty]));
    try {
      for (const v of variants) {
        const key = `${v.color}|${v.size}`; const ref = f.collection('inventory').doc(v.sku);
        await f.runTransaction(async (tx) => {
          const s = await tx.get(ref); const cur = s.data(); const next = want.has(key) ? want.get(key)! : cur?.onHand ?? 0;
          if (cur && next < (cur.reserved ?? 0)) throw new Error(`BELOW_RESERVED:${v.color} ${v.size}`);
          tx.set(ref, { sku: v.sku, productId, onHand: next, reserved: cur?.reserved ?? 0, lowStockThreshold: cur?.lowStockThreshold ?? 2 }, { merge: true });
          if (next !== (cur?.onHand ?? 0)) tx.set(f.collection('inventory_movements').doc(), { sku: v.sku, type: 'adjustment', qty: next - (cur?.onHand ?? 0), reason: 'Product editor', by: actor.uid, at: Date.now() });
        });
      }
    } catch (e) {
      const m = (e as Error).message;
      if (m.startsWith('BELOW_RESERVED')) return NextResponse.json({ error: `${m.split(':')[1]}: some of that stock is already held by customers' orders, so it cannot go lower.` }, { status: 409 });
      throw e;
    }
  }

  const doc: Record<string, any> = { ...(existing ?? {}) };
  delete doc.sourcing; delete doc.compareAtPrice;
  Object.assign(doc, {
    slug: productId, name: d.name, description: d.description, price: d.price, images: d.images, category: d.category, collections: d.collections, fulfilment: d.fulfilment, variants,
    featured: d.featured, isNew: d.isNew, bestSeller: d.bestSeller, status: d.published ? 'active' : 'draft', createdAt: existing?.createdAt ?? Date.now(), updatedAt: Date.now(),
  });
  if (d.compareAtPrice && d.compareAtPrice > d.price) doc.compareAtPrice = d.compareAtPrice;
  if (d.fulfilment === 'sourced') doc.sourcing = d.sourcing ?? { minDays: 7, maxDays: 14 };
  await f.collection('products').doc(productId).set(doc);
  revalidatePath('/', 'layout'); revalidateTag('catalog');
  await audit(actor, existing ? 'product:update' : 'product:create', productId, { name: d.name, published: d.published });
  return NextResponse.json({ ok: true, id: productId, slug: productId, live: d.published });
}

export async function PATCH(req: Request) {
  const actor = await requireAdmin(req, 'products');
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const p = z.object({ id: z.string().min(1), status: z.enum(['active', 'draft', 'archived']) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const ref = db().collection('products').doc(p.data.id);
  if (!(await ref.get()).exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await ref.update({ status: p.data.status, updatedAt: Date.now() });
  revalidatePath('/', 'layout'); revalidateTag('catalog');
  await audit(actor, `product:${p.data.status}`, p.data.id);
  return NextResponse.json({ ok: true });
}
