import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, IBM_Plex_Serif } from 'next/font/google';
import './globals.css';

const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-sans', display: 'swap' });
const serif = IBM_Plex_Serif({ subsets: ['latin'], weight: ['400'], variable: '--font-serif', display: 'swap', style: ['normal', 'italic'] });

const description =
  'Paste a client message to see what is confirmed, what is unclear and what to ask before you quote.';
export const metadata: Metadata = {
  metadataBase: new URL('https://briefready-codewarriors.vercel.app'),
  title: 'BriefReady – know what to ask before you quote',
  description,
  openGraph: { title: 'BriefReady', description, type: 'website', url: '/' },
};
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${sans.variable} ${serif.variable}`}><body>{children}</body></html>;
}
