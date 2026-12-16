import { defineConfig } from '@playwright/test';

const WEB_PORT = 3111;
const API_PORT = 4010;

// The behaviour tests use the Google Chrome that is already installed, so no browser download is
// needed. The pixel tests run in the pinned Playwright container with its bundled Chromium
// (`LODEMAP_BUNDLED_BROWSER=1`), so fonts and the browser build cannot drift with the runner image.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  // Pixel baselines need the pinned container, see e2e/visual.spec.ts. CI skips them elsewhere.
  ...(process.env.CI === undefined || process.env.LODEMAP_VISUAL !== undefined
    ? {}
    : { testIgnore: '**/visual.spec.ts' }),
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${String(WEB_PORT)}`,
    ...(process.env.LODEMAP_BUNDLED_BROWSER === undefined ? { channel: 'chrome' } : {}),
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
