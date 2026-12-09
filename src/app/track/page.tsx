import Link from 'next/link';
export default function Track() {
  return <div className="mx-auto max-w-md px-4 py-16 text-center"><h1 className="font-serif text-3xl">Track an order</h1><p className="mt-3 text-[13px] text-charcoal/70">Open the tracking link in your order confirmation email, or sign in to see all your orders.</p><Link href="/account" className="btn mt-6">My orders</Link></div>;
}
