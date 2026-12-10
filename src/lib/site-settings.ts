import { unstable_cache } from 'next/cache';
import { adminConfigured, db } from './firebase-admin';

export interface NavLink { label: string; href: string; highlight?: boolean }
export interface FooterGroup { title: string; links: NavLink[] }
export interface SiteSettings {
  brandName: string; tagline: string;
  announcement: string; announcementLinkLabel: string; announcementHref: string;
  contact: { email: string; phone: string; address: string; whatsapp: string; instagram: string };
  nav: NavLink[]; footer: FooterGroup[];
  home: {
    newInTitle: string; newInSub: string; bestTitle: string; bestSub: string; collectionsTitle: string; trendingTitle: string; trendingSub: string;
    storyKicker: string; storyTitle: string; storyBody: string;
    show: { newIn: boolean; best: boolean; collections: boolean; trending: boolean; story: boolean };
  };
  seo: { title: string; description: string };
  currencies: string[];
}

export const DEFAULT_SITE: SiteSettings = {
  brandName: 'ELEGLAMOUR', tagline: 'Elegance meets glamour in every piece',
  announcement: 'Free delivery thresholds apply — see delivery information', announcementLinkLabel: 'Shipping & returns', announcementHref: '/info/shipping',
  contact: { email: '', phone: '', address: '', whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_URL ?? '', instagram: '@eleglamour_' },
  nav: [
    { label: 'New In', href: '/shop?flag=new' }, { label: 'Clothing', href: '/shop' }, { label: 'Dresses', href: '/shop?category=dresses' }, { label: 'Tops', href: '/shop?category=tops' },
    { label: 'Bottoms', href: '/shop?category=trousers' }, { label: 'Outerwear', href: '/shop?category=outerwear' }, { label: 'Accessories', href: '/shop?category=accessories' },
    { label: 'Collections', href: '/collections' }, { label: 'Sale', href: '/shop?flag=sale', highlight: true },
  ],
  footer: [
    { title: 'Customer care', links: [{ label: 'Contact us', href: '/contact' }, { label: 'FAQ', href: '/info/faq' }, { label: 'Shipping information', href: '/info/shipping' }, { label: 'Returns & exchanges', href: '/info/returns' }, { label: 'Size guide', href: '/info/size-guide' }, { label: 'Track an order', href: '/track' }] },
    { title: 'ELEGLAMOUR', links: [{ label: 'About us', href: '/info/about' }, { label: 'Collections', href: '/collections' }, { label: 'New in', href: '/shop?flag=new' }] },
    { title: 'Legal', links: [{ label: 'Privacy policy', href: '/info/privacy' }, { label: 'Terms & conditions', href: '/info/terms' }, { label: 'Cookie information', href: '/info/cookies' }] },
  ],
  home: {
    newInTitle: 'New In', newInSub: 'Stay ahead of the style curve with our latest arrivals.', bestTitle: 'Best sellers', bestSub: 'The pieces our customers return to again and again.',
    collectionsTitle: 'Featured collections', trendingTitle: 'Trending now', trendingSub: 'Hand-picked favourites from the ELEGLAMOUR edit.',
    storyKicker: 'Pieces of Eleglamour', storyTitle: 'Elegance meets glamour in every piece',
    storyBody: 'ELEGLAMOUR curates women’s fashion for the modern wardrobe — from pieces we hold in our own stock to special finds we source to order, delivered to Kenya and around the world.',
    show: { newIn: true, best: true, collections: true, trending: true, story: true },
  },
  seo: { title: 'ELEGLAMOUR — Women’s fashion', description: 'Elegance meets glamour in every piece. Women’s fashion delivered internationally.' },
  currencies: ['KES', 'USD', 'GBP', 'EUR', 'UGX', 'TZS'],
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export function mergeSite(d: any): SiteSettings {
  if (!d || typeof d !== 'object') return DEFAULT_SITE;
  const arr = (v: any, fb: any) => (Array.isArray(v) && v.length ? v : fb);
  return {
    ...DEFAULT_SITE, ...d,
    contact: { ...DEFAULT_SITE.contact, ...(d.contact ?? {}) },
    home: { ...DEFAULT_SITE.home, ...(d.home ?? {}), show: { ...DEFAULT_SITE.home.show, ...(d.home?.show ?? {}) } },
    seo: { ...DEFAULT_SITE.seo, ...(d.seo ?? {}) },
    nav: arr(d.nav, DEFAULT_SITE.nav), footer: arr(d.footer, DEFAULT_SITE.footer), currencies: arr(d.currencies, DEFAULT_SITE.currencies),
  };
}
const readSite = unstable_cache(async () => { const s = await db().collection('store_settings').doc('site').get(); return s.exists ? (s.data() as Record<string, unknown>) : null; }, ['site-settings'], { revalidate: 300, tags: ['catalog'] });
export async function getSiteSettings(): Promise<SiteSettings> {
  if (!adminConfigured) return DEFAULT_SITE;
  try { return mergeSite(await readSite()); } catch { return DEFAULT_SITE; }
}
/** Admin-edited page (Firestore `pages/{slug}`); falls back to built-in default text. */
const readPage = unstable_cache(async (slug: string) => { const s = await db().collection('pages').doc(slug).get(); return s.exists ? (s.data() as Record<string, unknown>) : null; }, ['custom-page'], { revalidate: 300, tags: ['catalog'] });
export async function getCustomPage(slug: string): Promise<{ title: string; body: string[] } | null> {
  if (!adminConfigured) return null;
  try {
    const d = await readPage(slug);
    return d ? { title: String(d.title ?? slug), body: String(d.body ?? '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) } : null;
  } catch { return null; }
}
