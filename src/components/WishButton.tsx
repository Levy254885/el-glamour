'use client';
import { useStore } from './Providers';
export default function WishButton({ id, label = false }: { id: string; label?: boolean }) {
  const { wish, toggleWish } = useStore(); const on = wish.includes(id);
  return (
    <button type="button" onClick={(e) => { e.preventDefault(); toggleWish(id); }} aria-pressed={on} aria-label={on ? 'Remove from wish list' : 'Add to wish list'} className={label ? 'btn-outline w-full gap-2' : 'p-1.5 text-lg leading-none'}>
      <span aria-hidden>{on ? '★' : '☆'}</span>{label && <span>{on ? 'In your wish list' : 'Add to wish list'}</span>}
    </button>
  );
}
