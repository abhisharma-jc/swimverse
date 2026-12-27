import './globals.css';
import { Suspense } from 'react';
import { Flash } from '@/components/client';

export const metadata = { title: 'SWIMVERSE — Record. Understand. Share.', description: 'A social network and performance tracker for swimmers.' };
export const viewport = { themeColor: '#0a1f33', width: 'device-width', initialScale: 1 };
export const dynamic = 'force-dynamic';

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Suspense><Flash /></Suspense>
      </body>
    </html>
  );
}
