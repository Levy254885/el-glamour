'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { clientAuth, clientConfigured, authHeader } from '@/lib/firebase-client';
import { useStore } from '@/components/Providers';
import { NAV } from '@/lib/admin-config';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useStore(); const path = usePathname();
  const [ok, setOk] = useState<boolean | null>(null); const [why, setWhy] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState('');
  // UI gate only. Every /api/admin/* route re-checks authorisation on the server.
  useEffect(() => { if (!user) { setOk(null); return; } authHeader().then((h) => fetch('/api/admin/stats', { headers: h })).then(async (r) => { setOk(r.ok); if (!r.ok) { const j = await r.json().catch(() => ({})); setWhy(`${r.status}: ${j.error ?? 'Unknown error'}`); } }).catch((e) => { setOk(false); setWhy(String(e)); }); }, [user]);
  if (!clientConfigured) return <div className="p-10 text-center">Admin needs Firebase configured. See README.</div>;
  if (!authReady) return <p className="p-10 text-center">Loading…</p>;
  if (!user) return (
    <div className="mx-auto max-w-sm px-4 py-24"><h1 className="font-serif text-3xl">Admin sign in</h1>
      <form className="mt-6 space-y-5" onSubmit={async (e) => { e.preventDefault(); setErr(''); try { await signInWithEmailAndPassword(clientAuth(), email, pw); } catch { setErr('Sign in failed'); } }}>
        <input className="field" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" /><input className="field" type="password" required placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password" />
        {err && <p role="alert" className="text-[13px] text-[#b3261e]">{err}</p>}<button className="btn w-full">Sign in</button></form></div>);
  if (ok === null) return <p className="p-10 text-center">Checking access…</p>;
  if (!ok) return <div className="p-10 text-center"><p>Admin check failed.</p><p className="mx-auto mt-2 max-w-xl text-[13px] text-charcoal/70">{why}</p><button className="btn mt-4" onClick={() => signOut(clientAuth())}>Sign out</button></div>;
  return (
    <div className="min-h-screen bg-ivory md:grid md:grid-cols-[220px_1fr]">
      <aside className="bg-white p-4 md:min-h-screen md:border-r"><p className="mb-4 font-serif text-lg tracking-[0.25em]">ADMIN</p>
        <nav className="flex flex-wrap gap-x-4 gap-y-1 md:block md:space-y-1">{NAV.map(([l, h]) => { const href = `/admin${h ? '/' + h : ''}`; const on = path === href; return <Link key={l} href={href} className={`block rounded px-2 py-1.5 text-[13px] ${on ? 'bg-blush font-semibold' : 'hover:bg-ivory'}`}>{l}</Link>; })}</nav>
        <button className="mt-6 text-[12px] underline" onClick={() => signOut(clientAuth())}>Sign out</button></aside>
      <section className="overflow-x-auto p-4 md:p-8">{children}</section>
    </div>
  );
}
