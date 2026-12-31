import { defineConfig, devices } from '@playwright/test';

/** Runs against the app of `npm start`. One at a time: every test shares its data. */
export default defineConfig({
  testDir: '.',
  outputDir: '../test-results',
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { outputFolder: '../playwright-report', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.E2E_URL ?? 'http://localhost:3000',
    locale: 'es-CO',
    screenshot: 'only-on-failure',
    // A trace keeps what was typed, passwords included, so it is only for a failure.
    trace: 'retain-on-failure',
  },
});
