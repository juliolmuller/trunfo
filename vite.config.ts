/// <reference types="vitest/config" />
import reactPlugin from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    reactPlugin(),
    VitePWA({
      // Ask before reloading, so a new version never interrupts a hand.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'img/*.svg'],
      manifest: {
        id: '/',
        name: 'Trunfo — placar do jogo',
        short_name: 'Trunfo',
        description:
          'Placar ao vivo para o Trunfo em família: palpites, resultados e pontuação de cada partida.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#14432f',
        background_color: '#f7f2e7',
        categories: ['games', 'entertainment'],
        icons: [
          { src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/img/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  resolve: {
    alias: {
      '~': path.resolve(import.meta.dirname, 'src'),
    },
  },
  server: {
    port: 8080,
  },
  preview: {
    port: 8080,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/main.tsx', 'src/test/**'],
    },
  },
});
