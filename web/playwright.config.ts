import { defineConfig } from '@playwright/test';

const WEB_PORT = 3111;
const API_PORT = 4010;

// The tests use the Google Chrome that is already installed, so no browser download is needed.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  // Pixel baselines are checked locally only, see e2e/visual.spec.ts.
  ...(process.env.CI === undefined ? {} : { testIgnore: '**/visual.spec.ts' }),
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${String(WEB_PORT)}`,
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node e2e/fake-api.mjs',
      port: API_PORT,
      reuseExistingServer: true,
    },
    {
      // A production build, because the Content-Security-Policy differs from `next dev`.
      command: `pnpm build && pnpm start -p ${String(WEB_PORT)}`,
      port: WEB_PORT,
      timeout: 240_000,
      reuseExistingServer: true,
      env: { LODEMAP_API_URL: `http://127.0.0.1:${String(API_PORT)}` },
    },
  ],
});
