import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/firebase-admin';
import { audit, requireAdmin } from '@/lib/auth';
import { getSiteSettings } from '@/lib/site-settings';

const href = z.string().trim().max(300).refine((h) => /^(\/|https?:\/\/|mailto:|tel:)/.test(h), 'Invalid link');
const link = z.object({ label: z.string().trim().min(1).max(60), href, highlight: z.boolean().optional() });
const t = (n: number) => z.string().max(n);
const schema = z.object({
  brandName: z.string().trim().min(1).max(40), tagline: t(160), announcement: t(200), announcementLinkLabel: t(60),
  announcementHref: t(300).refine((h) => h === '' || /^(\/|https?:\/\/)/.test(h), 'Invalid link'),
  contact: z.object({ email: t(120), phone: t(40), address: t(200), whatsapp: t(200).refine((v) => v === '' || v.startsWith('https://'), 'WhatsApp link must start with https://'), instagram: t(60) }),
  nav: z.array(link).max(14), footer: z.array(z.object({ title: z.string().trim().min(1).max(60), links: z.array(link).max(14) })).max(6),
  home: z.object({ newInTitle: t(80), newInSub: t(300), bestTitle: t(80), bestSub: t(300), collectionsTitle: t(80), trendingTitle: t(80), trendingSub: t(300), storyKicker: t(80), storyTitle: t(120), storyBody: t(800),
    show: z.object({ newIn: z.boolean(), best: z.boolean(), collections: z.boolean(), trending: z.boolean(), story: z.boolean() }) }),
  seo: z.object({ title: t(70), description: t(200) }),
  currencies: z.array(z.enum(['KES', 'USD', 'GBP', 'EUR', 'UGX', 'TZS'])).min(1),
});
export async function GET(req: Request) {
  if (!(await requireAdmin(req, 'content'))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return NextResponse.json(await getSiteSettings());
}
export async function PUT(req: Request) {
  const actor = await requireAdmin(req, 'content');
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ? `${p.error.issues[0].path.join('.')}: ${p.error.issues[0].message}` : 'Invalid settings' }, { status: 400 });
  const data = { ...p.data, currencies: [...new Set(['KES', ...p.data.currencies])], updatedAt: Date.now() };
  await db().collection('store_settings').doc('site').set(data);
  revalidatePath('/', 'layout'); revalidateTag('catalog');
  await audit(actor, 'update:site', 'site');
  return NextResponse.json({ ok: true });
}
