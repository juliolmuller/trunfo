import { defineConfig } from 'vitest/config';

// Security rules tests run in Node against the Firestore emulator (see `test:rules`).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['firebase/**/*.test.ts'],
    testTimeout: 15_000,
    fileParallelism: false,
  },
});
