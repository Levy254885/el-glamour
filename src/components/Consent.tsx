'use client';
import { useEffect, useState } from 'react';
const GA = process.env.NEXT_PUBLIC_GA4_ID, PX = process.env.NEXT_PUBLIC_META_PIXEL_ID;
function load(src: string, inline?: string) { const s = document.createElement('script'); if (src) { s.src = src; s.async = true; } if (inline) s.text = inline; document.head.appendChild(s); }
function enable() {
  if (GA) { load(`https://www.googletagmanager.com/gtag/js?id=${GA}`); load('', `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA}');`); }
  if (PX) load('', `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PX}');fbq('track','PageView');`);
}
/** Analytics/pixels never load until the visitor accepts. Renders nothing if no IDs are configured. */
export default function Consent() {
  const [v, setV] = useState<string | null>('x');
  useEffect(() => { const c = localStorage.getItem('el_consent'); setV(c); if (c === 'yes') enable(); }, []);
  if (!GA && !PX) return null; if (v) return null;
  const set = (c: string) => { localStorage.setItem('el_consent', c); setV(c); if (c === 'yes') enable(); };
  return <div role="dialog" aria-label="Cookie consent" className="fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center justify-between gap-3 bg-charcoal px-6 py-4 text-xs text-white md:flex-row"><p>We use optional analytics cookies to improve your experience. See our <a className="underline" href="/info/cookies">cookie information</a>.</p><div className="flex gap-3"><button onClick={() => set('no')} className="border border-white/50 px-5 py-2 uppercase tracking-nap">Decline</button><button onClick={() => set('yes')} className="bg-white px-5 py-2 uppercase tracking-nap text-charcoal">Accept</button></div></div>;
}
