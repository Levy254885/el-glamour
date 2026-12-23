export type Fulfilment = 'stocked' | 'sourced';
export interface Variant { sku: string; size: string; color: string; colorHex?: string }
export interface Product {
  id: string; slug: string; name: string; description: string;
  price: number;            // KES, whole shillings (base currency)
  compareAtPrice?: number;
  images: string[];         // Cloudinary public IDs or absolute URLs
  category: string; collections: string[];
  fulfilment: Fulfilment;
  sourcing?: { minDays: number; maxDays: number; supplierId?: string; note?: string };
  variants: Variant[];
  featured?: boolean; isNew?: boolean; bestSeller?: boolean; salesCount?: number;
  status: 'active' | 'draft' | 'archived';
  seo?: { title?: string; description?: string };
  details?: string[]; createdAt?: number; demo?: boolean;
}
export interface Category { id: string; slug: string; name: string; image?: string; order?: number }
export interface Collection { id: string; slug: string; name: string; description: string; image?: string; demo?: boolean }
export interface Banner { id: string; title: string; subtitle?: string; cta?: string; href: string; image?: string; slot: 'hero' | 'editorial' | 'promo'; active: boolean }
export interface CartItem { productId: string; sku: string; qty: number }
export interface PricedLine {
  productId: string; sku: string; name: string; image?: string; size: string; color: string;
  qty: number; unitKes: number; lineKes: number; fulfilment: Fulfilment; available: boolean; maxQty: number; message?: string;
}
export interface ShippingRate { id: string; name: string; priceKes: number; freeOverKes?: number; minDays?: number; maxDays?: number }
export interface ShippingZone { id: string; name: string; countries: string[]; rates: ShippingRate[]; demo?: boolean }
export type OrderStatus = 'pending_payment' | 'paid' | 'processing' | 'sourcing' | 'ready_for_dispatch' | 'shipped' | 'partially_shipped' | 'delivered' | 'cancelled' | 'refunded' | 'on_hold';
export type ItemStatus = 'awaiting_payment' | 'reserved' | 'awaiting_sourcing' | 'sourcing' | 'ready' | 'shipped' | 'delivered' | 'cancelled';
export const PROCUREMENT_STATUSES = ['awaiting_sourcing','supplier_contacted','confirmed','purchased','in_transit','received','quality_check','ready_for_dispatch','cancelled'] as const;
