import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
const PAGES: Record<string, { title: string; body: string[] }> = {
  about: { title: 'About ELEG LAMOUR', body: ['ELEG LAMOUR — Pieces of Eleglamour — is a women’s fashion house built on one idea: elegance meets glamour in every piece.', 'Some pieces are held in our own stock and dispatched quickly. Others are sourced to order from trusted suppliers, and we tell you clearly which is which before you buy.', 'We serve customers in Kenya, across East Africa, the United Kingdom, the United States and Europe.'] },
  faq: { title: 'Frequently asked questions', body: ['What does “sourced to order” mean? We purchase the piece from our supplier after you order. The product page shows an estimated sourcing window; it is an estimate, not a guarantee.', 'Can I order stocked and sourced items together? Yes. Each item is tracked separately and may ship separately.', 'Which currencies can I browse in? You can browse in several currencies; the exact charge currency is shown before you pay.', 'How can I pay? Cards, and M-Pesa for customers in Kenya, via Flutterwave where enabled.'] },
  shipping: { title: 'Shipping information', body: ['Delivery options and prices depend on your country and are shown at checkout once you enter your address.', 'Free-delivery thresholds, where offered, are applied automatically.', 'Sourced-to-order items are dispatched after they are received and quality checked. Orders with both kinds of item can ship in parts, each with its own tracking number.', 'Delivery estimates are estimates only.'] },
  returns: { title: 'Returns & exchanges', body: ['Please contact us promptly if an item arrives damaged or incorrect. The store’s full returns window and conditions are configured by the business — update this page from your store settings before launch.'] },
  'size-guide': { title: 'Size guide', body: ['Sizes run XS–L. Measure your bust, waist and hips and compare with the garment notes on each product page. If you are between sizes, we suggest sizing up. Replace this text with your own measurement chart before launch.'] },
  privacy: { title: 'Privacy policy', body: ['We collect only the information needed to process orders, provide your account and respond to enquiries: name, email, phone, delivery address and order details. Payments are handled by Flutterwave; we never store card details. This is a template — have it reviewed for your jurisdictions (e.g. Kenya DPA, UK GDPR) before launch.'] },
  terms: { title: 'Terms & conditions', body: ['By placing an order you agree to these terms. Prices are shown in your selected display currency and are charged in the currency confirmed at payment. This is a template — have it reviewed by a qualified professional before launch.'] },
  cookies: { title: 'Cookie information', body: ['Essential cookies and local storage keep your bag and sign-in working. Optional analytics and advertising cookies are loaded only if you accept them in the consent banner.'] },
};
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = PAGES[(await params).slug]; return p ? { title: p.title } : {}; }
export function generateStaticParams() { return Object.keys(PAGES).map((slug) => ({ slug })); }
export default async function Info({ params }: P) {
  const p = PAGES[(await params).slug]; if (!p) notFound();
  return <article className="mx-auto max-w-2xl px-4 py-16"><h1 className="font-serif text-3xl">{p.title}</h1><div className="mt-6 space-y-4 text-[14px] leading-relaxed">{p.body.map((t, i) => <p key={i}>{t}</p>)}</div></article>;
}
