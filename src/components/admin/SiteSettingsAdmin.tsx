'use client';
import { useEffect, useState } from 'react';
import { authHeader } from '@/lib/firebase-client';
import { useStore } from '../Providers';
import type { FooterGroup, NavLink, SiteSettings } from '@/lib/site-settings';

const navToText = (n: NavLink[]) => n.map((l) => `${l.label} | ${l.href}${l.highlight ? ' | *' : ''}`).join('\n');
const textToNav = (t: string): NavLink[] => t.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [label, href, h] = l.split('|').map((x) => x.trim()); return { label, href, ...(h === '*' ? { highlight: true } : {}) }; }).filter((l) => l.label && l.href);
const footToText = (g: FooterGroup[]) => g.map((x) => `# ${x.title}\n${x.links.map((l) => `${l.label} | ${l.href}`).join('\n')}`).join('\n\n');
const textToFoot = (t: string): FooterGroup[] => { const out: FooterGroup[] = []; t.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => { if (l.startsWith('#')) out.push({ title: l.replace(/^#+\s*/, ''), links: [] }); else if (out.length) out[out.length - 1].links.push(...textToNav(l)); }); return out.filter((g) => g.title); };

function Txt({ label, value, onChange, area, hint }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; hint?: string }) {
  return <label className="block"><span className="label">{label}</span>{hint && <span className="ml-2 text-[11px] text-charcoal/50">{hint}</span>}{area ? <textarea rows={4} className="field" value={value} onChange={(e) => onChange(e.target.value)} /> : <input className="field" value={value} onChange={(e) => onChange(e.target.value)} />}</label>;
}
function Card({ title, children }: { title: string; children: React.ReactNode }) { return <section className="space-y-4 border bg-white p-5"><h2 className="font-serif text-xl">{title}</h2>{children}</section>; }

export default function SiteSettingsAdmin() {
  const { toast } = useStore();
  const [s, setS] = useState<SiteSettings | null>(null); const [nav, setNav] = useState(''); const [foot, setFoot] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { authHeader().then((h) => fetch('/api/admin/site', { headers: h })).then((r) => r.json()).then((j: SiteSettings) => { setS(j); setNav(navToText(j.nav)); setFoot(footToText(j.footer)); }); }, []);
  if (!s) return <p>Loading…</p>;
  const up = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setS({ ...s, [k]: v });
  const upC = (k: keyof SiteSettings['contact'], v: string) => setS({ ...s, contact: { ...s.contact, [k]: v } });
  const upH = (k: keyof Omit<SiteSettings['home'], 'show'>, v: string) => setS({ ...s, home: { ...s.home, [k]: v } });
  const upShow = (k: keyof SiteSettings['home']['show'], v: boolean) => setS({ ...s, home: { ...s.home, show: { ...s.home.show, [k]: v } } });
  async function save() {
    setBusy(true);
    const body = { ...s, nav: textToNav(nav), footer: textToFoot(foot) };
    const r = await fetch('/api/admin/site', { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); setBusy(false); toast(r.ok ? 'Saved — the live site is updated' : j.error ?? 'Save failed');
  }
  return (
    <div className="max-w-3xl space-y-6"><h1 className="font-serif text-3xl">Site, homepage & navigation</h1>
      <Card title="Brand & announcement bar">
        <Txt label="Brand name" value={s.brandName} onChange={(v) => up('brandName', v)} /><Txt label="Tagline" value={s.tagline} onChange={(v) => up('tagline', v)} />
        <Txt label="Announcement text (top bar)" value={s.announcement} onChange={(v) => up('announcement', v)} /><Txt label="Announcement link label" value={s.announcementLinkLabel} onChange={(v) => up('announcementLinkLabel', v)} /><Txt label="Announcement link" value={s.announcementHref} onChange={(v) => up('announcementHref', v)} hint="e.g. /info/shipping" />
        <Txt label="Search engine title" value={s.seo.title} onChange={(v) => setS({ ...s, seo: { ...s.seo, title: v } })} /><Txt label="Search engine description" area value={s.seo.description} onChange={(v) => setS({ ...s, seo: { ...s.seo, description: v } })} /></Card>
      <Card title="Contact & social">
        <Txt label="Support email" value={s.contact.email} onChange={(v) => upC('email', v)} /><Txt label="Phone" value={s.contact.phone} onChange={(v) => upC('phone', v)} /><Txt label="Address" value={s.contact.address} onChange={(v) => upC('address', v)} />
        <Txt label="WhatsApp link" value={s.contact.whatsapp} onChange={(v) => upC('whatsapp', v)} hint="https://wa.me/<number> — leave blank to hide" /><Txt label="Instagram handle" value={s.contact.instagram} onChange={(v) => upC('instagram', v)} /></Card>
      <Card title="Main menu"><Txt area label="One link per line:  Label | /link   (add  | *  to highlight, e.g. Sale)" value={nav} onChange={setNav} /></Card>
      <Card title="Footer links"><Txt area label="Start each column with # Title, then one link per line:  Label | /link" value={foot} onChange={setFoot} /></Card>
      <Card title="Homepage sections">
        {([['newIn', 'New In'], ['best', 'Best sellers'], ['collections', 'Featured collections'], ['trending', 'Trending now'], ['story', 'Brand story']] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={s.home.show[k]} onChange={(e) => upShow(k, e.target.checked)} />Show “{l}”</label>)}
        <Txt label="New In — title" value={s.home.newInTitle} onChange={(v) => upH('newInTitle', v)} /><Txt label="New In — text" value={s.home.newInSub} onChange={(v) => upH('newInSub', v)} />
        <Txt label="Best sellers — title" value={s.home.bestTitle} onChange={(v) => upH('bestTitle', v)} /><Txt label="Best sellers — text" value={s.home.bestSub} onChange={(v) => upH('bestSub', v)} />
        <Txt label="Collections — title" value={s.home.collectionsTitle} onChange={(v) => upH('collectionsTitle', v)} />
        <Txt label="Trending — title" value={s.home.trendingTitle} onChange={(v) => upH('trendingTitle', v)} /><Txt label="Trending — text" value={s.home.trendingSub} onChange={(v) => upH('trendingSub', v)} />
        <Txt label="Brand story — small heading" value={s.home.storyKicker} onChange={(v) => upH('storyKicker', v)} /><Txt label="Brand story — title" value={s.home.storyTitle} onChange={(v) => upH('storyTitle', v)} /><Txt area label="Brand story — text" value={s.home.storyBody} onChange={(v) => upH('storyBody', v)} />
        <p className="text-[12px] text-charcoal/60">Hero and editorial images are managed under Banners; products under Products and Collections.</p></Card>
      <Card title="Currencies customers can choose">
        <div className="flex flex-wrap gap-4">{['KES', 'USD', 'GBP', 'EUR', 'UGX', 'TZS'].map((c) => <label key={c} className="flex items-center gap-2 text-[13px]"><input type="checkbox" disabled={c === 'KES'} checked={s.currencies.includes(c)} onChange={(e) => up('currencies', e.target.checked ? [...s.currencies, c] : s.currencies.filter((x) => x !== c))} />{c}</label>)}</div>
        <p className="text-[12px] text-charcoal/60">KES is the base currency and always available. Other currencies need a working exchange-rate key.</p></Card>
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
    </div>
  );
}
