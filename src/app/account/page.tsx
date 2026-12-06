'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { signOut, updateProfile } from 'firebase/auth';
import { useStore } from '@/components/Providers';
import { clientAuth, authHeader } from '@/lib/firebase-client';
export default function Account() {
  const { user, authReady, money, toast } = useStore();
  const [orders, setOrders] = useState<any[]>([]); const [name, setName] = useState('');
  useEffect(() => { if (user) { setName(user.displayName ?? ''); authHeader().then((h) => fetch('/api/orders', { headers: h })).then((r) => r.json()).then((j) => Array.isArray(j) && setOrders(j)).catch(() => {}); } }, [user]);
  if (!authReady) return <p className="py-24 text-center">Loading…</p>;
  if (!user) return <div className="py-24 text-center"><p>Please sign in to view your account.</p><Link href="/login?next=/account" className="btn mt-4">Sign in</Link></div>;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12"><h1 className="font-serif text-3xl">My account</h1><p className="mt-1 text-[13px] text-charcoal/60">{user.email}</p>
      <div className="mt-4 flex gap-6 text-[12px]"><Link href="/account/wishlist" className="underline">Wish list</Link><button className="underline" onClick={() => signOut(clientAuth())}>Sign out</button></div>
      <h2 className="label mt-10 text-charcoal">Profile</h2>
      <form className="mt-3 flex items-end gap-3" onSubmit={async (e) => { e.preventDefault(); await updateProfile(user, { displayName: name }); toast('Profile updated'); }}><label className="flex-1"><span className="label">Name</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></label><button className="btn">Save</button></form>
      <h2 className="label mt-10 text-charcoal">Order history</h2>
      {orders.length === 0 ? <p className="mt-3 text-[13px]">No orders yet.</p> : <ul className="mt-3 divide-y border-y">{orders.map((o) => <li key={o.id} className="flex justify-between py-3 text-[13px]"><Link href={`/order/${o.id}`} className="underline">{o.number}</Link><span className="capitalize">{o.status.replace(/_/g, ' ')}</span><span>{money(o.totalKes)}</span></li>)}</ul>}
      <p className="mt-6 text-[12px] text-charcoal/60">Delivery addresses are saved per order at checkout.</p>
    </div>
  );
}
