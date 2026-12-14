/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Audio von Aufgaben, die nicht freigegeben sind: kommt nicht in den Offline-Speicher der Schülerversion. */
function audioOhneFreigabe(): string[] {
  const wurzel = 'inhalt/aufgaben'
  const pfade: string[] = []
  for (const band of readdirSync(wurzel)) {
    for (const datei of readdirSync(join(wurzel, band)).filter((d) => d.endsWith('.json'))) {
      const a = JSON.parse(readFileSync(join(wurzel, band, datei), 'utf8'))
      if (a.status === 'freigegeben') continue
      for (const { pfad } of a.audio ?? []) pfade.push(pfad, pfad.replace(/\.mp3$/, '--*.mp3'))
    }
  }
  return pfade
}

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
        background_color: '#ffffff',
        theme_color: '#ffc629',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App, alle Audios und Bilder offline verfügbar
        globPatterns: ['**/*.{js,css,html,svg,mp3,webp,jpg,png}'],
        globIgnores: ['**/node_modules/**', ...audioOhneFreigabe()],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
})
