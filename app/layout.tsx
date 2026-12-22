import type { Metadata, Viewport } from 'next';
import { Schibsted_Grotesk, Source_Serif_4 } from 'next/font/google';
import './globals.css';

const sans = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap', style: ['normal', 'italic'] });

export const metadata: Metadata = { title: 'BriefReady – review a client request', description: 'Paste a client request and get an editable brief, a deliverables checklist and questions to send back.' };
export const viewport: Viewport = { themeColor: '#18202e' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${sans.variable} ${serif.variable}`}><body>{children}</body></html>;
}
