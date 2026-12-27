'use client';
export default function Error({ reset }: { error: Error; reset: () => void }) { return <div className="py-32 text-center"><h1 className="font-serif text-3xl">Something went wrong</h1><button onClick={reset} className="btn mt-6">Try again</button></div>; }
