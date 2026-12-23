'use client';
import { Children, useRef, type ReactNode } from 'react';

/** Swipeable row (touch) with arrow buttons (tablet/desktop). Each child becomes one slide sized by `itemClass`. */
export default function Slider({ children, itemClass = 'w-[46%] sm:w-[31%] lg:w-[23%]', label }: { children: ReactNode; itemClass?: string; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const by = (dir: 1 | -1) => { const el = track.current; if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' }); };
  return (
    <div className="group relative min-w-0">
      <div ref={track} role="region" aria-label={label} tabIndex={0} className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-4 [&::-webkit-scrollbar]:hidden">
        {Children.toArray(children).map((c, i) => <div key={i} className={`shrink-0 snap-start ${itemClass}`}>{c}</div>)}
      </div>
      <button type="button" aria-label="Previous" onClick={() => by(-1)} className="absolute left-1 top-[38%] hidden h-10 w-10 items-center justify-center rounded-full border border-charcoal/15 bg-white/95 text-lg shadow-sm transition hover:bg-white md:flex">‹</button>
      <button type="button" aria-label="Next" onClick={() => by(1)} className="absolute right-1 top-[38%] hidden h-10 w-10 items-center justify-center rounded-full border border-charcoal/15 bg-white/95 text-lg shadow-sm transition hover:bg-white md:flex">›</button>
    </div>
  );
}
