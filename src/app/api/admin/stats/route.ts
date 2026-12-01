import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { requireAdmin } from '@/lib/auth';
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const f = db();
  const [orders, inv, proc] = await Promise.all([
    f.collection('orders').orderBy('createdAt', 'desc').limit(500).get(),
    f.collection('inventory').get(),
    f.collection('procurement').where('status', 'in', ['awaiting_sourcing', 'supplier_contacted', 'confirmed', 'purchased', 'in_transit']).get(),
  ]);
  const all = orders.docs.map((d) => ({ id: d.id, ...d.data() })) as any[];
  const paid = all.filter((o) => o.paymentStatus === 'paid' && o.status !== 'refunded');
  const revenue = paid.reduce((a, o) => a + o.totalKes, 0);
  const byDay: Record<string, number> = {};
  paid.forEach((o) => { const k = new Date(o.createdAt).toISOString().slice(0, 10); byDay[k] = (byDay[k] ?? 0) + o.totalKes; });
  const sold: Record<string, { name: string; qty: number }> = {};
  paid.forEach((o) => o.items.forEach((i: any) => { sold[i.productId] = { name: i.name, qty: (sold[i.productId]?.qty ?? 0) + i.qty }; }));
  return NextResponse.json({
    orders: all.length, paidOrders: paid.length, revenueKes: revenue, aovKes: paid.length ? Math.round(revenue / paid.length) : 0,
    pending: all.filter((o) => o.status === 'pending_payment').length, awaitingProcurement: proc.size,
    lowStock: inv.docs.map((d) => d.data()).filter((d) => d.onHand - d.reserved <= (d.lowStockThreshold ?? 2)).map((d) => ({ sku: d.sku, available: d.onHand - d.reserved })),
    trend: Object.entries(byDay).sort().slice(-30).map(([date, kes]) => ({ date, kes })),
    best: Object.values(sold).sort((a, b) => b.qty - a.qty).slice(0, 5), recent: all.slice(0, 8).map((o) => ({ id: o.id, number: o.number, name: o.name, totalKes: o.totalKes, status: o.status })),
  });
}
