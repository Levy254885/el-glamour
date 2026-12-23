'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { clientAuth, clientConfigured, authHeader } from '@/lib/firebase-client';
import { useStore } from '@/components/Providers';
import { NAV_GROUPS } from '@/lib/admin-config';

interface Me { role: string; permissions: string[]; email: string }
function can(me: Me, perm: string) {
  if (!perm) return true; if (perm === 'owner') return me.role === 'owner';
  return me.role === 'owner' || me.role === 'manager' || me.permissions.includes(perm);
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useStore(); const path = usePathname();
  const [me, setMe] = useState<Me | null>(null); const [ok, setOk] = useState<boolean | null>(null); const [why, setWhy] = useState('');
  const [menuOpen, setMenuOpen] = useState(false); const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState('');
  // UI gate only. Every /api/admin/* route re-checks authorisation on the server.
  useEffect(() => {
    if (!user) { setOk(null); setMe(null); return; }
    authHeader().then((h) => fetch('/api/admin/me', { headers: h })).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setMe({ role: j.role, permissions: j.permissions ?? [], email: j.email }); setOk(true); } else { setOk(false); setWhy(`${r.status}: ${j.error ?? 'Unknown error'}`); }
    }).catch((e) => { setOk(false); setWhy(String(e)); });
  }, [user]);
  if (!clientConfigured) return <div className="p-10 text-center">Admin needs Firebase configured. See README.</div>;
  if (!authReady) return <p className="p-10 text-center">Loading…</p>;
  if (!user) return (
    <div className="mx-auto max-w-sm px-4 py-24"><h1 className="font-serif text-3xl">Admin sign in</h1>
      <form className="mt-6 space-y-5" onSubmit={async (e) => { e.preventDefault(); setErr(''); try { await signInWithEmailAndPassword(clientAuth(), email, pw); } catch { setErr('Sign in failed'); } }}>
        <input className="field" type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" /><input className="field" type="password" required placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Password" />
        {err && <p role="alert" className="text-[13px] text-[#b3261e]">{err}</p>}<button className="btn w-full">Sign in</button></form></div>);
  if (ok === null || !me) {
    if (ok === false) return <div className="p-10 text-center"><p>Admin check failed.</p><p className="mx-auto mt-2 max-w-xl text-[13px] text-charcoal/70">{why}</p><button className="btn mt-4" onClick={() => signOut(clientAuth())}>Sign out</button></div>;
    return <p className="p-10 text-center">Checking access…</p>;
  }
  return (
    <div className="min-h-screen bg-ivory md:grid md:grid-cols-[230px_1fr]">
      <aside className="bg-white p-4 md:min-h-screen md:border-r"><p className="font-serif text-lg tracking-[0.25em]">ADMIN</p><p className="mb-4 text-[11px] capitalize text-charcoal/60">{me.email} · {me.role}</p>
        <button className="mb-3 border px-3 py-1.5 text-[12px] md:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>{menuOpen ? 'Close menu' : '☰ Menu'}</button>
        <nav className={`space-y-4 ${menuOpen ? 'block' : 'hidden'} md:block`}>
          <Link href="/admin" onClick={() => setMenuOpen(false)} className={`block rounded px-2 py-1.5 text-[13px] ${path === '/admin' ? 'bg-blush font-semibold' : 'hover:bg-ivory'}`}>Dashboard</Link>
          {NAV_GROUPS.map((g) => {
            const items = g.items.filter(([, , perm]) => (perm === 'manager' ? me.role === 'owner' || me.role === 'manager' : can(me, perm)));
            if (!items.length) return null;
            const links = items.map(([l, h]) => { const href = `/admin/${h}`; return <Link key={l} href={href} onClick={() => setMenuOpen(false)} className={`block rounded px-2 py-1.5 text-[13px] ${path === href ? 'bg-blush font-semibold' : 'hover:bg-ivory'}`}>{l}</Link>; });
            return g.advanced ? <details key={g.title} open={items.some(([, h]) => path === `/admin/${h}`)}><summary className="label cursor-pointer px-2">{g.title}</summary><div className="mt-1">{links}</div></details>
              : <div key={g.title}><p className="label mb-1 px-2">{g.title}</p>{links}</div>;
          })}
        </nav>
        <Link href="/" className="mt-6 block text-[12px] underline" target="_blank">View website</Link>
        <button className="mt-2 text-[12px] underline" onClick={() => signOut(clientAuth())}>Sign out</button></aside>
      <section className="overflow-x-auto p-4 md:p-8">{children}</section>
    </div>
  );
}
