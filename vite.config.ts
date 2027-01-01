import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// Configure Vue, la PWA installable et l'environnement de test.
export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: './',
        name: 'Appli du Guit',
        short_name: 'Le Guit',
        description: 'Recherche et favoris pour les événements du Guit',
        lang: 'fr',
        start_url: './',
        scope: './',
        theme_color: '#d4d4d4',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        navigateFallback: 'index.html',
        // Les images sont mises en cache à la demande avec un nombre d'entrées limité.
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.destination === 'image' && url.hostname !== 'tile.openstreetmap.org',
            handler: 'CacheFirst',
            options: {
              cacheName: 'event-images',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 150, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
  },
})
