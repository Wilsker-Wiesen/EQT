/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'EQT – Hörverstehen Französisch',
        short_name: 'EQT',
        lang: 'de',
        display: 'standalone',
        start_url: '.',
        background_color: '#f7f5f0',
        theme_color: '#1f5fbf',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: {
        // App, alle Audios und Bilder offline verfügbar
        globPatterns: ['**/*.{js,css,html,svg,mp3,webp,jpg,png}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
})
