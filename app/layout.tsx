import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'BriefReady | CodeWarriors', description: 'Turn a client request into a clear, editable project brief.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
