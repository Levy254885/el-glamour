'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import ProductImage from './ProductImage';
import Price from './Price';

export interface HeroItem { slug: string; name: string; priceKes: number; compareAtPrice?: number; image?: string }
interface Props { title: string; subtitle?: string; cta?: string; href: string; bgImage?: string; items: HeroItem[] }

/** Animated 3D "ring" of pieces: drag/swipe to spin it, tap a piece to open it, arrows/keys to step. Auto-rotates when idle (not with reduced-motion). */
export default function Hero3D({ title, subtitle, cta, href, bgImage, items }: Props) {
  const cards = useMemo(() => {
    const base = items.slice(0, 8); if (!base.length) return [] as HeroItem[];
    const out = [...base]; while (out.length < 6) out.push(...base);
    return out.slice(0, Math.min(8, out.length));
  }, [items]);
  const N = cards.length; const step = N ? 360 / N : 360;
  const [dim, setDim] = useState({ w: 150, h: 200 }); const [active, setActive] = useState(0);
  const R = N ? Math.round(dim.w / 2 / Math.tan(Math.PI / Math.max(N, 3))) + 28 : 0;

  const ring = useRef<HTMLDivElement>(null); const tilt = useRef<HTMLDivElement>(null); const els = useRef<(HTMLDivElement | null)[]>([]);
  const st = useRef({ rot: 0, vel: 0, target: null as number | null, dragging: false, hover: false, moved: 0, startX: 0, startRot: 0, lastX: 0, lastT: 0, lastTouch: 0 });
  const live = useRef({ N, step, R, active: 0 }); live.current.N = N; live.current.step = step; live.current.R = R;

  useEffect(() => { // card size by screen
    const set = () => { const w = window.innerWidth; setDim(w < 640 ? { w: 150, h: 200 } : w < 1024 ? { w: 190, h: 254 } : { w: 230, h: 308 }); };
    set(); window.addEventListener('resize', set); return () => window.removeEventListener('resize', set);
  }, []);

  useEffect(() => { // animation loop (direct DOM writes: no React re-render per frame)
    if (!N) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0; let last = performance.now();
    const apply = () => {
      const { rot } = st.current; const { step: sp, R: radius, N: n } = live.current;
      if (ring.current) ring.current.style.transform = `translateZ(${-radius}px) rotateY(${rot}deg)`;
      els.current.forEach((el, i) => { if (!el) return; const d = Math.cos(((i * sp + rot) * Math.PI) / 180); el.style.opacity = String(0.3 + 0.7 * Math.max(0, d)); el.style.pointerEvents = d > 0.35 ? 'auto' : 'none'; });
      const idx = ((Math.round(-rot / sp) % n) + n) % n;
      if (idx !== live.current.active) { live.current.active = idx; setActive(idx); }
    };
    const frame = (t: number) => {
      const dt = Math.min(48, t - last) / 16.67; last = t; const s = st.current;
      if (!s.dragging) {
        if (Math.abs(s.vel) > 0.02) { s.rot += s.vel * dt; s.vel *= Math.pow(0.94, dt); if (Math.abs(s.vel) <= 0.02) { s.vel = 0; s.target = Math.round(s.rot / live.current.step) * live.current.step; } }
        else if (s.target !== null) { s.rot += (s.target - s.rot) * Math.min(1, 0.12 * dt); if (Math.abs(s.target - s.rot) < 0.05) { s.rot = s.target; s.target = null; } }
        else if (!reduce && !s.hover && t - s.lastTouch > 2500) s.rot -= 0.1 * dt;
      }
      apply(); raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame); return () => cancelAnimationFrame(raf);
  }, [N]);

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const s = st.current; s.dragging = true; s.moved = 0; s.startX = e.clientX; s.startRot = s.rot; s.lastX = e.clientX; s.lastT = performance.now(); s.vel = 0; s.target = null; s.lastTouch = performance.now();
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - s.startX; s.moved = Math.max(s.moved, Math.abs(dx)); s.rot = s.startRot + dx * 0.4;
      const now = performance.now(); s.vel = (((ev.clientX - s.lastX) * 0.4) / Math.max(1, now - s.lastT)) * 16.67; s.lastX = ev.clientX; s.lastT = now;
    };
    const up = () => {
      s.dragging = false; s.lastTouch = performance.now();
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (Math.abs(s.vel) < 0.02) s.target = Math.round(s.rot / live.current.step) * live.current.step;
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const go = (dir: 1 | -1) => { const s = st.current; s.vel = 0; s.lastTouch = performance.now(); s.target = Math.round(s.rot / live.current.step) * live.current.step - dir * live.current.step; };
  const onHoverMove = (e: React.PointerEvent<HTMLDivElement>) => { // gentle tilt toward the mouse (desktop only)
    if (e.pointerType !== 'mouse' || !tilt.current) return;
    const r = e.currentTarget.getBoundingClientRect(); tilt.current.style.transform = `rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 10}deg)`;
  };

  const cur = cards[active];
  return (
    <section className="relative isolate overflow-hidden bg-ivory" aria-label="Featured pieces">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-blush/80 via-ivory to-champagne/70" />
      {bgImage && <div className="pointer-events-none absolute inset-0 -z-10 opacity-20"><ProductImage src={bgImage} alt="" sizes="100vw" /></div>}
      <div className="animate-float pointer-events-none absolute -left-16 top-10 -z-10 h-56 w-56 rounded-full bg-gold/25 blur-3xl" />
      <div className="animate-float pointer-events-none absolute -right-10 bottom-0 -z-10 h-64 w-64 rounded-full bg-white/70 blur-3xl [animation-delay:-4s]" />

      <div className="mx-auto grid max-w-[1400px] items-center gap-4 px-4 py-8 sm:px-6 md:py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8 lg:py-16">
        <div className="animate-rise text-center lg:text-left">
          <p className="label text-gold">New season</p>
          <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">{title}</h1>
          {subtitle && <p className="mx-auto mt-4 max-w-md text-[14px] leading-relaxed text-charcoal/75 lg:mx-0">{subtitle}</p>}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link href={href} className="btn">{cta ?? 'Shop now'}</Link>
            <Link href="/shop?flag=new" className="btn-outline">New in</Link>
          </div>
          {N > 0 && <p className="mt-5 hidden text-[11px] uppercase tracking-nap text-charcoal/50 sm:block">Drag to spin · tap a piece to view it</p>}
        </div>

        {N > 0 && (
          <div>
            <div tabIndex={0} role="group" aria-roledescription="carousel" aria-label="Spin through featured pieces. Use left and right arrow keys."
              onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); }}
              onPointerDown={onDown} onPointerMove={onHoverMove}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') st.current.hover = true; }} onPointerLeave={() => { st.current.hover = false; if (tilt.current) tilt.current.style.transform = 'rotateX(0deg)'; }}
              onClickCapture={(e) => { if (st.current.moved > 6) { e.preventDefault(); e.stopPropagation(); st.current.moved = 0; } }}
              className="relative mx-auto cursor-grab select-none touch-pan-y outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-gold"
              style={{ height: dim.h + 70, perspective: '1100px' }}>
              <div ref={tilt} className="absolute inset-0 transition-transform duration-300" style={{ transformStyle: 'preserve-3d' }}>
                <div ref={ring} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transformStyle: 'preserve-3d', transform: `translateZ(${-R}px)` }}>
                  {cards.map((c, i) => (
                    <div key={`${c.slug}-${i}`} ref={(el) => { els.current[i] = el; }} className="absolute" style={{ width: dim.w, height: dim.h, left: -dim.w / 2, top: -dim.h / 2, transform: `rotateY(${i * step}deg) translateZ(${R}px)`, backfaceVisibility: 'hidden' }}>
                      <Link href={`/product/${c.slug}`} draggable={false} className="group relative block h-full w-full overflow-hidden bg-white shadow-[0_18px_40px_-12px_rgba(21,21,21,0.35)]" aria-label={c.name}>
                        <ProductImage src={c.image} alt={c.name} sizes="(max-width:640px) 150px, 230px" priority={i < 3} />
                        <span className="absolute inset-x-0 bottom-0 bg-white/90 px-2 py-1.5 text-center text-[10px] uppercase tracking-nap text-charcoal">{c.name}</span>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-center gap-4" aria-live="polite">
              <button type="button" aria-label="Previous piece" onClick={() => go(-1)} className="h-10 w-10 rounded-full border border-charcoal/25 bg-white/80 text-lg transition hover:bg-white">‹</button>
              <div className="min-w-[10rem] text-center text-[13px]"><p className="font-serif text-lg">{cur?.name}</p>{cur && <Price kes={cur.priceKes} compare={cur.compareAtPrice} className="text-charcoal/70" />}<Link href={`/product/${cur?.slug ?? ''}`} className="mt-1 block text-[11px] uppercase tracking-nap underline underline-offset-4">View piece</Link></div>
              <button type="button" aria-label="Next piece" onClick={() => go(1)} className="h-10 w-10 rounded-full border border-charcoal/25 bg-white/80 text-lg transition hover:bg-white">›</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
