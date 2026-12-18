import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const containerChromiumPath = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const hasContainerChromium = fs.existsSync(containerChromiumPath);
const externalBaseUrl = process.env.E2E_BASE_URL;
const e2ePort = Number(process.env.E2E_PORT ?? 3199);

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: externalBaseUrl ?? `http://127.0.0.1:${e2ePort}`,
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: hasContainerChromium
      ? {
          executablePath: containerChromiumPath,
        }
      : undefined,
  },
  webServer: externalBaseUrl
    ? undefined
    : {
        command:
          `rm -f .data/e2e-playwright.sqlite* && ` +
          `PORT=${e2ePort} NODE_ENV=production SQLITE_PATH=.data/e2e-playwright.sqlite ` +
          `ALLOW_SQLITE_IN_PRODUCTION=true TRUST_PROXY=false ` +
          `SITE_URL=https://example.org ENABLE_CONDITION_GUIDES=true ` +
          `ADMIN_PASSCODE=E2EAdminPass#2026 ` +
          `SESSION_SECRET=e2e-playwright-session-secret-0123456789 ` +
          `PUBLIC_SIGNUP_ENABLED=false ` +
          `npx tsx server.ts`,
        url: `http://127.0.0.1:${e2ePort}/api/health`,
        reuseExistingServer: false,
        timeout: 60_000,
      },
});
