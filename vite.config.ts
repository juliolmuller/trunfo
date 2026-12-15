/// <reference types="vitest/config" />
import reactPlugin from '@vitejs/plugin-react-swc';
import path from 'node:path';
import analyzerPlugin from 'rollup-plugin-analyzer';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [reactPlugin()],
  resolve: {
    alias: {
      '~': path.resolve(import.meta.dirname, 'src'),
    },
  },
  server: {
    port: 8080,
  },
  build: {
    rolldownOptions: {
      plugins: [
        analyzerPlugin({
          summaryOnly: true,
          limit: 10,
        }),
      ],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.spec.{ts,tsx}',
        'src/**/*.d.ts',
        'src/main.tsx',
        'src/services/firebase/**',
        'src/test/**',
      ],
    },
  },
});
