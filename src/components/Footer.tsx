'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { SiteSettings } from '@/lib/site-settings';
export default function Footer({ site }: { site: SiteSettings }) {
  const [email, setEmail] = useState(''); const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle');
  async function sub(e: React.FormEvent) { e.preventDefault(); const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }); setState(r.ok ? 'ok' : 'err'); }
  const c = site.contact; const ig = c.instagram.replace('@', '');
  return (
    <footer className="mt-24 border-t bg-ivory">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:py-14">
        {site.footer.map((g) => <div key={g.title}><p className="label mb-4 text-charcoal">{g.title}</p><ul className="space-y-2">{g.links.map((l) => <li key={l.label}><Link href={l.href} className="text-[13px] hover:underline">{l.label}</Link></li>)}</ul></div>)}
        <div className="col-span-2 lg:col-span-1">
          <p className="label mb-4 text-charcoal">Newsletter</p>
          <form onSubmit={sub} className="flex gap-2"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" className="field" /><button className="btn !px-4">Join</button></form>
          {state === 'ok' && <p className="mt-2 text-xs text-gold" role="status">Thank you for subscribing.</p>}
          {state === 'err' && <p className="mt-2 text-xs text-[#b3261e]" role="alert">Could not subscribe. Check your email and try again.</p>}
          <div className="mt-6 space-y-2 text-[13px]">
            {ig && <p><a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener" className="hover:underline">Instagram @{ig}</a></p>}
            {c.whatsapp && <p><a href={c.whatsapp} target="_blank" rel="noopener" className="hover:underline">WhatsApp support</a></p>}
            {c.email && <p><a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a></p>}
            {c.phone && <p><a href={`tel:${c.phone.replace(/\s/g, '')}`} className="hover:underline">{c.phone}</a></p>}
            {c.address && <p className="text-charcoal/70">{c.address}</p>}
          </div>
        </div>
      </div>
      <div className="border-t py-5 text-center text-[11px] tracking-wide text-charcoal/60">© {new Date().getFullYear()} {site.brandName} — Pieces of Eleglamour. All rights reserved.</div>
    </footer>
  );
}
