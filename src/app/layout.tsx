import type { Metadata } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Consent from '@/components/Consent';
import { getSiteSettings } from '@/lib/site-settings';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const url = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
export const revalidate = 60;
export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSettings();
  return {
    metadataBase: new URL(url),
    title: { default: site.seo.title, template: `%s | ${site.brandName}` },
    description: site.seo.description,
    openGraph: { siteName: site.brandName, type: 'website' },
    verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } : undefined,
  };
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteSettings();
  const ig = site.contact.instagram.replace('@', '');
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: site.brandName, url, ...(ig ? { sameAs: [`https://instagram.com/${ig}`] } : {}) };
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <Script id="org-ld" type="application/ld+json" strategy="beforeInteractive">{JSON.stringify(org)}</Script>
        <Providers><Header site={site} /><main id="main">{children}</main><Footer site={site} /><Consent /></Providers>
      </body>
    </html>
  );
}
