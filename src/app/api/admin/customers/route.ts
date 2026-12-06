import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { requireAdmin } from '@/lib/auth';
export async function GET(req: Request) {
  if (!(await requireAdmin(req, 'customers'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const f = db();
  const [users, orders, admins] = await Promise.all([f.collection('users').limit(2000).get(), f.collection('orders').orderBy('createdAt', 'desc').limit(3000).get(), f.collection('admin_users').get()]);
  const adminIds = new Set(admins.docs.map((d) => d.id));
  const map = new Map<string, { email: string; name: string; hasAccount: boolean; joinedAt: number | null; orders: number; paidOrders: number; lifetimeKes: number; lastOrderAt: number | null }>();
  users.docs.filter((d) => !adminIds.has(d.id)).forEach((d) => { const u = d.data(); const e = String(u.email ?? '').toLowerCase(); if (e) map.set(e, { email: e, name: u.name ?? '', hasAccount: true, joinedAt: u.createdAt ?? null, orders: 0, paidOrders: 0, lifetimeKes: 0, lastOrderAt: null }); });
  orders.docs.forEach((d) => {
    const o = d.data(); const e = String(o.email ?? '').toLowerCase(); if (!e) return;
    const c = map.get(e) ?? { email: e, name: o.name ?? '', hasAccount: false, joinedAt: null, orders: 0, paidOrders: 0, lifetimeKes: 0, lastOrderAt: null };
    c.orders++; if (o.paymentStatus === 'paid' && o.status !== 'refunded') { c.paidOrders++; c.lifetimeKes += o.totalKes ?? 0; }
    c.lastOrderAt = Math.max(c.lastOrderAt ?? 0, o.createdAt ?? 0) || null; if (!c.name) c.name = o.name ?? ''; map.set(e, c);
  });
  return NextResponse.json([...map.values()].sort((a, b) => b.lifetimeKes - a.lifetimeKes));
}
