import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'GTA VI — Carte de Leonida',
    short_name: 'GTA Map',
    description:
      'Carte interactive de Leonida : bâtiments et lieux de Grand Theft Auto VI, avec leur équivalent réel.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    lang: 'fr',
    dir: 'ltr',
    background_color: '#0b1220',
    theme_color: '#0b1220',
    categories: ['games', 'navigation', 'reference'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
