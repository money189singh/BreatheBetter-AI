import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'BreatheBetter AI — Urban Air Quality & Health Companion',
    short_name: 'BreatheAI',
    description:
      'Personalized urban air quality, atmospheric weather, multi-location AQI maps, exposure tracking, and health coaching.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#04121b',
    theme_color: '#04121b',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
