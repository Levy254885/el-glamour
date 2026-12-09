'use client';
import { useStore } from './Providers';
export default function Price({ kes, compare, className = '' }: { kes: number; compare?: number; className?: string }) {
  const { money } = useStore();
  return (
    <span className={className}>
      {compare && compare > kes ? <><span className="mr-2 text-charcoal/50 line-through">{money(compare)}</span><span className="text-[#b3261e]">{money(kes)}</span></> : money(kes)}
    </span>
  );
}
