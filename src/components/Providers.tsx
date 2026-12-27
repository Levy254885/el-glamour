'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { clientAuth, clientConfigured, authHeader } from '@/lib/firebase-client';
import type { CartItem } from '@/lib/types';

interface Ctx {
  items: CartItem[]; add: (i: CartItem) => void; setQty: (sku: string, q: number) => void; swap: (oldSku: string, i: CartItem) => void; remove: (sku: string) => void; clear: () => void; count: number;
  currency: string; setCurrency: (c: string) => void; rates: Record<string, number>; currencies: string[];
  money: (kes: number) => string; user: User | null; authReady: boolean;
  wish: string[]; toggleWish: (id: string) => Promise<boolean>; toast: (m: string) => void;
}
const C = createContext<Ctx>(null as unknown as Ctx);
export const useStore = () => useContext(C);
const ZERO = new Set(['KES', 'UGX', 'TZS']);

export default function Providers({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [currency, setCur] = useState('KES');
  const [rates, setRates] = useState<Record<string, number>>({});
  const [currencies, setCurrencies] = useState(['KES']);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!clientConfigured);
  const [wish, setWish] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem('el_bag') ?? '[]')); } catch { /* ignore */ } }, []);
  useEffect(() => { try { localStorage.setItem('el_bag', JSON.stringify(items)); } catch { /* ignore */ } }, [items]);
  useEffect(() => {
    fetch('/api/rates').then((r) => r.json()).then((j) => {
      setRates(j.rates ?? {}); setCurrencies(j.available ?? ['KES']);
      const saved = localStorage.getItem('el_cur'); const pick = saved ?? j.suggested;
      if (pick && (j.available ?? []).includes(pick)) setCur(pick);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!clientConfigured) return;
    return onAuthStateChanged(clientAuth(), async (u) => {
      setUser(u); setAuthReady(true);
      if (u) { fetch('/api/account/sync', { method: 'POST', headers: await authHeader() }).catch(() => {}); const r = await fetch('/api/wishlist', { headers: await authHeader() }).then((x) => x.json()).catch(() => ({ ids: [] })); setWish(r.ids ?? []); } else setWish([]);
    });
  }, []);
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(null), 2800); }, []);
  const add = useCallback((i: CartItem) => setItems((p) => { const f = p.find((x) => x.sku === i.sku); return f ? p.map((x) => (x.sku === i.sku ? { ...x, qty: Math.min(20, x.qty + i.qty) } : x)) : [...p, i]; }), []);
  const setQty = useCallback((sku: string, q: number) => setItems((p) => p.map((x) => (x.sku === sku ? { ...x, qty: Math.max(1, Math.min(20, q)) } : x))), []);
  const swap = useCallback((o: string, i: CartItem) => setItems((p) => { const rest = p.filter((x) => x.sku !== o); const f = rest.find((x) => x.sku === i.sku); return f ? rest.map((x) => (x.sku === i.sku ? { ...x, qty: Math.min(20, x.qty + i.qty) } : x)) : [...rest, i]; }), []);
  const remove = useCallback((sku: string) => setItems((p) => p.filter((x) => x.sku !== sku)), []);
  const clear = useCallback(() => setItems([]), []);
  const setCurrency = (c: string) => { setCur(c); localStorage.setItem('el_cur', c); };
  const money = useCallback((kes: number) => {
    const rate = currency === 'KES' ? 1 : rates[currency]; const cur = rate ? currency : 'KES'; const v = kes * (rate ?? 1);
    return new Intl.NumberFormat('en', { style: 'currency', currency: cur, maximumFractionDigits: ZERO.has(cur) ? 0 : 2 }).format(ZERO.has(cur) ? Math.round(v) : v);
  }, [currency, rates]);
  const toggleWish = useCallback(async (id: string) => {
    if (!user) { toast('Sign in to save to your wish list'); return false; }
    const on = !wish.includes(id); setWish((w) => (on ? [...w, id] : w.filter((x) => x !== id)));
    await fetch('/api/wishlist', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ productId: id, on }) });
    return true;
  }, [user, wish, toast]);
  const value = useMemo(() => ({ items, add, setQty, swap, remove, clear, count: items.reduce((a, i) => a + i.qty, 0), currency, setCurrency, rates, currencies, money, user, authReady, wish, toggleWish, toast }), [items, add, setQty, swap, remove, clear, currency, rates, currencies, money, user, authReady, wish, toggleWish, toast]);
  return (
    <C.Provider value={value}>
      {children}
      {msg && <div role="status" className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 bg-charcoal px-6 py-3 text-xs tracking-wide text-white">{msg}</div>}
    </C.Provider>
  );
}
