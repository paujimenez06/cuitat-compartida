// Task 032: browser tests of the IPO metrics (docs/ipo/IPO.md §5). Run with `npm run test:e2e`.
// Uses the Chrome already installed on the machine (no browser download); set PW_CHANNEL=chromium to use
// Playwright's own Chromium after `npx playwright install chromium`.
import { defineConfig } from '@playwright/test';

const PORT = 5199;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts', // not *.test.ts / *.spec.ts, so `npm test` (Vitest) never picks them up
  timeout: 90_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: process.env.PW_CHANNEL ?? 'chrome',
    headless: true,
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
