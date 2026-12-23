import { NextResponse } from 'next/server';
import { adminConfigured, db } from '@/lib/firebase-admin';
import { verifyUser } from '@/lib/auth';

// Returns a specific reason so the admin screen can tell "not an admin" apart from "server misconfigured".
export async function GET(req: Request) {
  if (!adminConfigured) return NextResponse.json({ error: 'Server is missing Firebase Admin env variables', code: 'no_admin_env' }, { status: 500 });
  try {
    const t = await verifyUser(req);
    if (!t) return NextResponse.json({ error: 'Your sign-in token was rejected. Check the FIREBASE_ADMIN_* values belong to the same Firebase project as NEXT_PUBLIC_FIREBASE_*, then sign in again.', code: 'bad_token' }, { status: 401 });
    const f = db();
    const a = await f.collection('admin_users').doc(t.uid).get();
    if (!a.exists) return NextResponse.json({ error: `No admin_users document with ID ${t.uid}`, code: 'no_admin_doc', uid: t.uid }, { status: 403 });
    if (a.data()?.active === false) return NextResponse.json({ error: 'This admin account is marked inactive', code: 'inactive', uid: t.uid }, { status: 403 });

    const ad = a.data()!; if (!(ad.role === 'owner' || ad.role === 'manager' || (ad.permissions ?? []).includes('orders'))) return NextResponse.json({ limited: true, role: ad.role });

    const [orders, inv, proc] = await Promise.allSettled([
      f.collection('orders').orderBy('createdAt', 'desc').limit(500).get(),
      f.collection('inventory').get(),
      f.collection('procurement').where('status', 'in', ['awaiting_sourcing', 'supplier_contacted', 'confirmed', 'purchased', 'in_transit']).get(),
    ]);
    const orderDocs = orders.status === 'fulfilled' ? orders.value.docs : [];
    const invDocs = inv.status === 'fulfilled' ? inv.value.docs : [];
    const all = orderDocs.map((d) => ({ id: d.id, ...d.data() })) as any[];
    const paid = all.filter((o) => o.paymentStatus === 'paid' && o.status !== 'refunded');
    const revenue = paid.reduce((s, o) => s + o.totalKes, 0);
    const byDay: Record<string, number> = {};
    paid.forEach((o) => { const k = new Date(o.createdAt).toISOString().slice(0, 10); byDay[k] = (byDay[k] ?? 0) + o.totalKes; });
    const sold: Record<string, { name: string; qty: number }> = {};
    paid.forEach((o) => (o.items ?? []).forEach((i: any) => { sold[i.productId] = { name: i.name, qty: (sold[i.productId]?.qty ?? 0) + i.qty }; }));
    return NextResponse.json({
      orders: all.length, paidOrders: paid.length, revenueKes: revenue, aovKes: paid.length ? Math.round(revenue / paid.length) : 0,
      pending: all.filter((o) => o.status === 'pending_payment').length, awaitingProcurement: proc.status === 'fulfilled' ? proc.value.size : 0,
      lowStock: invDocs.map((d) => d.data()).filter((d) => d.onHand - d.reserved <= (d.lowStockThreshold ?? 2)).map((d) => ({ sku: d.sku, available: d.onHand - d.reserved })),
      trend: Object.entries(byDay).sort().slice(-30).map(([date, kes]) => ({ date, kes })),
      best: Object.values(sold).sort((x, y) => y.qty - x.qty).slice(0, 5), recent: all.slice(0, 8).map((o) => ({ id: o.id, number: o.number, name: o.name, totalKes: o.totalKes, status: o.status })),
      warnings: [orders, inv, proc].filter((r) => r.status === 'rejected').map((r) => String((r as PromiseRejectedResult).reason?.message ?? r)),
    });
  } catch (e) {
    return NextResponse.json({ error: `Server error: ${(e as Error).message}`, code: 'server_error' }, { status: 500 });
  }
}
