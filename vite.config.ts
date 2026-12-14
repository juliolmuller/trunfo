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
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-is|scheduler)[\\/]/,
              priority: 40,
            },
            {
              name: 'mui',
              test: /node_modules[\\/](@mui|@emotion|@popperjs|stylis|react-transition-group|clsx)[\\/]/,
              priority: 30,
            },
            {
              name: 'firebase',
              test: /node_modules[\\/](@firebase|firebase|web-vitals|idb)[\\/]/,
              priority: 20,
              // Keep dynamically imported telemetry out of the initial vendor chunk.
              tags: ['$initial'],
            },
            {
              name: 'dnd',
              test: /node_modules[\\/](react-beautiful-dnd|react-redux|redux|css-box-model|raf-schd|use-memo-one|memoize-one|hoist-non-react-statics|tiny-invariant)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
      plugins: [
        analyzerPlugin({
          summaryOnly: true,
          limit: 10,
        }),
      ],
    },
  },
});
