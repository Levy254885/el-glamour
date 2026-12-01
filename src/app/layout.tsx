import type { Metadata } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Consent from '@/components/Consent';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const url = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: 'ELEG LAMOUR — Women’s fashion', template: '%s | ELEG LAMOUR' },
  description: 'Elegance meets glamour in every piece. Women’s fashion delivered internationally.',
  openGraph: { siteName: 'ELEG LAMOUR', type: 'website' },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } : undefined,
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'ELEG LAMOUR', url, sameAs: ['https://instagram.com/eleglamour_'] };
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <Script id="org-ld" type="application/ld+json" strategy="beforeInteractive">{JSON.stringify(org)}</Script>
        <Providers><Header /><main id="main">{children}</main><Footer /><Consent /></Providers>
      </body>
    </html>
  );
}
