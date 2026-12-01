'use client';
import Link from 'next/link';
import { useState } from 'react';
const wa = process.env.NEXT_PUBLIC_WHATSAPP_URL;
const cols: [string, [string, string][]][] = [
  ['Customer care', [['Contact us', '/contact'], ['FAQ', '/info/faq'], ['Shipping information', '/info/shipping'], ['Returns & exchanges', '/info/returns'], ['Size guide', '/info/size-guide'], ['Track an order', '/track']]],
  ['ELEG LAMOUR', [['About us', '/info/about'], ['Collections', '/collections'], ['New in', '/shop?flag=new']]],
  ['Legal', [['Privacy policy', '/info/privacy'], ['Terms & conditions', '/info/terms'], ['Cookie information', '/info/cookies']]],
];
export default function Footer() {
  const [email, setEmail] = useState(''); const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle');
  async function sub(e: React.FormEvent) { e.preventDefault(); const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }); setState(r.ok ? 'ok' : 'err'); }
  return (
    <footer className="mt-24 border-t bg-ivory">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-4">
        {cols.map(([h, links]) => <div key={h}><p className="label mb-4 text-charcoal">{h}</p><ul className="space-y-2">{links.map(([l, href]) => <li key={l}><Link href={href} className="text-[13px] hover:underline">{l}</Link></li>)}</ul></div>)}
        <div>
          <p className="label mb-4 text-charcoal">Newsletter</p>
          <form onSubmit={sub} className="flex gap-2"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" className="field" /><button className="btn !px-4">Join</button></form>
          {state === 'ok' && <p className="mt-2 text-xs text-gold" role="status">Thank you for subscribing.</p>}
          {state === 'err' && <p className="mt-2 text-xs text-[#b3261e]" role="alert">Could not subscribe. Check your email and try again.</p>}
          <p className="mt-6 text-[13px]"><a href="https://instagram.com/eleglamour_" target="_blank" rel="noopener" className="hover:underline">Instagram @eleglamour_</a></p>
          {wa && <p className="mt-2 text-[13px]"><a href={wa} target="_blank" rel="noopener" className="hover:underline">WhatsApp support</a></p>}
        </div>
      </div>
      <div className="border-t py-5 text-center text-[11px] tracking-wide text-charcoal/60">© {new Date().getFullYear()} ELEG LAMOUR — Pieces of Eleglamour. All rights reserved.</div>
    </footer>
  );
}
