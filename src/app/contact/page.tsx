'use client';
import { useState } from 'react';
const wa = process.env.NEXT_PUBLIC_WHATSAPP_URL;
export default function Contact() {
  const [f, setF] = useState({ name: '', email: '', message: '' }); const [s, setS] = useState<'idle' | 'ok' | 'err'>('idle');
  async function go(e: React.FormEvent) { e.preventDefault(); const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }); setS(r.ok ? 'ok' : 'err'); }
  return <div className="mx-auto max-w-lg px-4 py-16"><h1 className="text-center font-serif text-3xl">Contact us</h1>
    {s === 'ok' ? <p role="status" className="mt-8 text-center">Thank you — we’ll be in touch soon.</p> : <form onSubmit={go} className="mt-8 space-y-5">
      <label className="block"><span className="label">Name</span><input required className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="block"><span className="label">Email</span><input required type="email" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="block"><span className="label">Message</span><textarea required minLength={5} rows={5} className="field" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
      {s === 'err' && <p role="alert" className="text-[13px] text-[#b3261e]">Could not send your message. Please try again.</p>}<button className="btn w-full">Send</button></form>}
    {wa && <p className="mt-8 text-center text-[13px]">Prefer WhatsApp? <a className="underline" href={wa} target="_blank" rel="noopener">Message us</a></p>}</div>;
}
