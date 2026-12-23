import Link from 'next/link';
export default function NotFound() { return <div className="py-32 text-center"><h1 className="font-serif text-4xl">Page not found</h1><Link href="/shop" className="btn mt-6">Continue shopping</Link></div>; }
