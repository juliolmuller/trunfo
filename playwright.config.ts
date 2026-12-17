import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the built app (`bun run build:emulator`) in a real
 * browser against the Firebase Emulator Suite. Use `bun run test:e2e`, which
 * builds, starts the emulators and runs these tests.
 *
 * Set `E2E_BASE_URL` to run against a server of that same build that is already
 * up (`bun run build:emulator && bun run preview`), with the emulators started
 * for its project (`demo-trunfo-e2e`). Not `bun run dev`: that app uses the
 * development project, which the tests don't clear between journeys. Set
 * `E2E_CHROMIUM_PATH` to use a Chromium already installed.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173';
const executablePath = process.env.E2E_CHROMIUM_PATH;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    trace: 'off',
    locale: 'pt-BR',
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  projects: [
    {
      name: 'mobile',
      use: {
        ...devices['Pixel 7'],
        launchOptions: executablePath ? { executablePath } : undefined,
      },
    },
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        launchOptions: executablePath ? { executablePath } : undefined,
      },
      grep: /@desktop/,
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'bun run preview --host 127.0.0.1 --port 4173 --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
});
