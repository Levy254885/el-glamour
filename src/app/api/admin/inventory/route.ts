import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';
import { audit, requireAdmin } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
const schema = z.object({ sku: z.string().min(1), delta: z.number().int().optional(), setTo: z.number().int().min(0).optional(), reason: z.string().min(2).max(200), lowStockThreshold: z.number().int().min(0).optional() });
export async function POST(req: Request) {
  const actor = await requireAdmin(req, 'inventory');
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success || (p.data.delta == null && p.data.setTo == null)) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  const firestore = db(); const ref = firestore.collection('inventory').doc(p.data.sku);
  try {
    await firestore.runTransaction(async (tx) => {
      const s = await tx.get(ref); const cur = s.data() ?? { onHand: 0, reserved: 0 };
      const next = p.data.setTo ?? cur.onHand + (p.data.delta ?? 0);
      if (next < cur.reserved) throw new Error('BELOW_RESERVED');
      tx.set(ref, { sku: p.data.sku, onHand: next, reserved: cur.reserved ?? 0, ...(p.data.lowStockThreshold != null ? { lowStockThreshold: p.data.lowStockThreshold } : {}) }, { merge: true });
      tx.set(firestore.collection('inventory_movements').doc(), { sku: p.data.sku, type: 'adjustment', qty: next - cur.onHand, reason: p.data.reason, by: actor.uid, at: Date.now() });
    });
  } catch (e) { return NextResponse.json({ error: (e as Error).message === 'BELOW_RESERVED' ? 'Cannot set stock below reserved quantity' : 'Failed' }, { status: 409 }); }
  void FieldValue;
  await audit(actor, 'inventory:adjust', p.data.sku, { ...p.data });
  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
