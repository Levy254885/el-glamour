'use client';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from '@/components/Providers';
import { authHeader } from '@/lib/firebase-client';
const STEPS = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered'];
const L: Record<string, string> = { pending_payment: 'Pending payment', paid: 'Paid', processing: 'Processing', sourcing: 'Sourcing', ready_for_dispatch: 'Ready for dispatch', shipped: 'Shipped', partially_shipped: 'Partially shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded', on_hold: 'Under review', awaiting_payment: 'Awaiting payment', reserved: 'Being prepared', awaiting_sourcing: 'Awaiting sourcing', ready: 'Ready for dispatch' };
export default function Order() {
  const { id } = useParams<{ id: string }>(); const t = useSearchParams().get('t') ?? '';
  const { money, clear } = useStore();
  const [o, setO] = useState<any>(null); const [err, setErr] = useState(''); const [retrying, setRetrying] = useState(false); const [retryErr, setRetryErr] = useState('');
  useEffect(() => {
    let stop = false;
    async function load() {
      if (t) await fetch('/api/payments/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: id, token: t }) }).catch(() => {});
      const r = await fetch(`/api/orders?id=${id}&t=${t}`, { headers: await authHeader() });
      if (!r.ok) { setErr('We could not find this order.'); return; }
      const j = await r.json(); if (stop) return; setO(j); if (j.paymentStatus === 'paid') clear();
    }
    load(); return () => { stop = true; };
  }, [id, t]); // eslint-disable-line react-hooks/exhaustive-deps
  async function retry() {
    setRetrying(true); setRetryErr('');
    const r = await fetch('/api/payments/retry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: id, token: t }) });
    const j = await r.json().catch(() => ({})); setRetrying(false);
    if (r.ok && j.link) window.location.href = j.link; else setRetryErr(j.error ?? 'Could not restart payment.');
  }
  if (err) return <p className="py-24 text-center">{err}</p>;
  if (!o) return <p className="py-24 text-center">Loading your order…</p>;
  const step = Math.max(0, STEPS.indexOf(o.status === 'sourcing' ? 'processing' : o.status === 'partially_shipped' ? 'shipped' : o.status === 'ready_for_dispatch' ? 'processing' : o.status));
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label text-gold">{o.paymentStatus === 'paid' ? 'Thank you' : 'Order'}</p><h1 className="font-serif text-3xl">Order {o.number}</h1>
      <p className="mt-2 text-[13px]">Status: <b>{L[o.status] ?? o.status}</b> · Payment: <b className="capitalize">{o.paymentStatus}</b></p>
      {o.paymentStatus === 'pending' && <p className="mt-2 text-[13px] text-charcoal/70">We are confirming your payment with our payment provider. This page updates once it is verified — refresh in a moment.</p>}
      {o.status === 'pending_payment' && ['failed', 'cancelled'].includes(o.paymentStatus) && t && <div role="alert" className="mt-4 border p-4 text-[13px]">{o.paymentStatus === 'failed' ? 'Your payment did not go through.' : 'The payment was cancelled.'} We are holding your items for a short time.<button className="btn mt-3 block" disabled={retrying} onClick={retry}>{retrying ? 'Redirecting…' : 'Try payment again'}</button>{retryErr && <p className="mt-2 text-[#b3261e]">{retryErr}</p>}</div>}
      {o.status === 'on_hold' && <p className="mt-2 text-[13px] text-charcoal/70">We have received your payment and our team is reviewing your order. We will email you shortly.</p>}
      {!['cancelled', 'refunded', 'on_hold'].includes(o.status) && <ol className="mt-6 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[10px] uppercase tracking-nap sm:text-[11px]">{STEPS.map((s, i) => <li key={s} className={i <= step ? 'text-charcoal' : 'text-charcoal/30'}>{L[s]}</li>)}</ol>}
      <h2 className="label mt-10 text-charcoal">Items</h2>
      <ul className="divide-y border-y">{o.items.map((i: any) => <li key={i.idx} className="flex justify-between py-3 text-[13px]"><span>{i.name} × {i.qty}<br /><span className="text-charcoal/60">{i.color} · {i.size} · {i.fulfilment === 'sourced' ? 'Sourced to order' : 'From stock'}</span>{i.trackingNumber && <><br />Tracking: {i.trackingNumber}</>}</span><span className="text-right">{money(i.unitKes * i.qty)}<br /><span className="text-[11px] text-gold">{L[i.status] ?? i.status}</span></span></li>)}</ul>
      <dl className="mt-4 space-y-1 text-[13px]"><div className="flex justify-between"><dt>Delivery ({o.shippingRate})</dt><dd>{money(o.shippingKes)}</dd></div>{o.discountKes > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{money(o.discountKes)}</dd></div>}<div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(o.totalKes)}</dd></div><div className="flex justify-between text-charcoal/60"><dt>Charged as</dt><dd>{o.chargeAmount} {o.chargeCurrency}</dd></div></dl>
      <h2 className="label mt-8 text-charcoal">Delivering to</h2><p className="text-[13px]">{o.name}<br />{o.shippingAddress.address}, {o.shippingAddress.city}{o.shippingAddress.region ? `, ${o.shippingAddress.region}` : ''}<br />{o.shippingAddress.country}</p>
      <Link href="/shop" className="btn mt-8">Continue shopping</Link>
    </div>
  );
}
