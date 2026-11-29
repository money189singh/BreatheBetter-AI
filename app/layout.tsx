import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight } from 'next/font/google';
import ExtensionErrorGuard from '@/components/ExtensionErrorGuard';
import GmpQuotaBanner from '@/components/GmpQuotaBanner';
import OfflineIndicator from '@/components/OfflineIndicator';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-inter-tight',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#04121b',
};

export const metadata: Metadata = {
  title: 'BreatheBetter AI — Urban Air Quality & Weather Assistant',
  description:
    'Liquid-glass Urban Air Quality Assistant helping families and communities navigate severe smog, high AQI, and urban air pollution with personalized daily plans, interactive air maps, and clear impact explanations.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'BreatheBetter AI',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'BreatheBetter AI — Urban Air Quality & Weather Assistant',
    description:
      'Personalized air quality guidance, interactive safer-route air map, adaptive daily routines, indoor air strategies, and transparent impact explanations in a liquid-glass atmospheric interface.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BreatheBetter AI — Urban Air Quality & Weather Assistant',
    description:
      'Navigate high AQI and winter smog with personalized guidance and clear impact explanations.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${interTight.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/extension-guard.js" />
      </head>
      <body
        className="h-full bg-[#04121b] text-white antialiased selection:bg-sky-300/30 selection:text-white"
        suppressHydrationWarning
      >
        <ExtensionErrorGuard />
        <GmpQuotaBanner />
        <OfflineIndicator />
        {children}
      </body>
    </html>
  );
}
