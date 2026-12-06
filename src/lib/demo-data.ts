import type { Product, Category, Collection, Banner, ShippingZone } from './types';
// DEMONSTRATION DATA — not real business records. Replace via /admin.
const sizes = ['XS', 'S', 'M', 'L'];
function variants(prefix: string, colors: [string, string][]) {
  return colors.flatMap(([color, hex]) => sizes.map((size) => ({ sku: `${prefix}-${color.slice(0, 3).toUpperCase()}-${size}`, size, color, colorHex: hex })));
}
const base = { status: 'active' as const, demo: true, images: [] as string[], collections: [] as string[] };
export const demoProducts: Product[] = [
  { ...base, id: 'd1', slug: 'satin-slip-dress', name: 'Satin slip dress', description: 'A bias-cut satin slip dress with delicate adjustable straps and a fluid, floor-grazing drape.', price: 14500, category: 'dresses', collections: ['occasion'], fulfilment: 'stocked', variants: variants('SSD', [['Blush', '#F7E3E5'], ['Black', '#151515']]), isNew: true, featured: true, bestSeller: true, details: ['Bias-cut satin', 'Adjustable straps', 'Lined'] },
  { ...base, id: 'd2', slug: 'tailored-wool-blazer', name: 'Tailored wool-blend blazer', description: 'A softly structured single-breasted blazer cut from a wool blend with a relaxed shoulder.', price: 21500, compareAtPrice: 26000, category: 'outerwear', collections: ['tailoring'], fulfilment: 'sourced', sourcing: { minDays: 10, maxDays: 18, note: 'Sourced to order from our partner atelier.' }, variants: variants('TWB', [['Ivory', '#FAF8F4'], ['Champagne', '#E8D8C5']]), isNew: true, bestSeller: true },
  { ...base, id: 'd3', slug: 'pleated-midi-skirt', name: 'Pleated midi skirt', description: 'Knife-pleated midi skirt with a concealed side zip and a fluid swing.', price: 9800, category: 'skirts', collections: ['tailoring'], fulfilment: 'stocked', variants: variants('PMS', [['Champagne', '#E8D8C5']]), featured: true },
  { ...base, id: 'd4', slug: 'silk-blend-blouse', name: 'Silk-blend blouse', description: 'A relaxed blouse with a concealed placket and softly gathered cuffs.', price: 8900, category: 'tops', collections: ['occasion'], fulfilment: 'stocked', variants: variants('SBB', [['Ivory', '#FAF8F4'], ['Blush', '#F7E3E5']]), isNew: true },
  { ...base, id: 'd5', slug: 'wide-leg-trousers', name: 'High-rise wide-leg trousers', description: 'Fluid wide-leg trousers with a high waist and front pleats.', price: 11200, compareAtPrice: 13500, category: 'trousers', collections: ['tailoring'], fulfilment: 'stocked', variants: variants('WLT', [['Black', '#151515']]), bestSeller: true },
  { ...base, id: 'd6', slug: 'structured-top-handle-bag', name: 'Structured top-handle bag', description: 'A compact top-handle bag with a detachable strap and gold-tone hardware.', price: 17500, category: 'accessories', collections: ['occasion'], fulfilment: 'sourced', sourcing: { minDays: 7, maxDays: 14 }, variants: [{ sku: 'STH-CHM-OS', size: 'One size', color: 'Champagne', colorHex: '#E8D8C5' }], featured: true },
  { ...base, id: 'd7', slug: 'two-piece-linen-set', name: 'Linen co-ord set', description: 'A matching linen shirt and tailored short set.', price: 16800, category: 'sets', collections: ['resort'], fulfilment: 'stocked', variants: variants('LCS', [['Ivory', '#FAF8F4']]), isNew: true },
  { ...base, id: 'd8', slug: 'draped-evening-gown', name: 'Draped evening gown', description: 'A floor-length crepe gown with a draped cowl back.', price: 32000, category: 'dresses', collections: ['occasion'], fulfilment: 'sourced', sourcing: { minDays: 14, maxDays: 21 }, variants: variants('DEG', [['Black', '#151515']]), featured: true, bestSeller: true },
];
export const demoCategories: Category[] = ['dresses', 'tops', 'bottoms', 'skirts', 'trousers', 'outerwear', 'sets', 'accessories'].map((s, i) => ({ id: s, slug: s, name: s[0].toUpperCase() + s.slice(1), order: i }));
export const demoCollections: Collection[] = [
  { id: 'occasion', slug: 'occasion', name: 'The Occasion Edit', description: 'Pieces to turn heads at every celebration.', demo: true },
  { id: 'tailoring', slug: 'tailoring', name: 'Considered Tailoring', description: 'Sharp, feminine structure for every day.', demo: true },
  { id: 'resort', slug: 'resort', name: 'Resort', description: 'Easy, elegant pieces for warmer days.', demo: true },
];
export const demoBanners: Banner[] = [
  { id: 'b1', slot: 'hero', title: 'The main event', subtitle: 'Prepare to turn heads in impactful pieces from our occasion edit', cta: 'Shop occasion', href: '/collections/occasion', active: true },
  { id: 'b2', slot: 'editorial', title: 'Considered tailoring', subtitle: 'Sharp, feminine structure', cta: 'Shop tailoring', href: '/collections/tailoring', active: true },
];
// Demo zones only — real rates must be set in /admin/shipping. Flagged so the UI labels them.
export const demoZones: ShippingZone[] = [
  { id: 'ke', name: 'Kenya (demo rates)', countries: ['KE'], demo: true, rates: [{ id: 'ke-std', name: 'Standard delivery', priceKes: 0, minDays: 2, maxDays: 5 }] },
];
