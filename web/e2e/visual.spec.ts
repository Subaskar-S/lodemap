import { expect, test } from '@playwright/test';

// Pixel baselines (the first screen of each page) depend on the operating system's font rendering, so they are made and checked
// on the maintainer's machine only (`pnpm e2e:visual`). CI skips this file (see the config).
const PAGES = ['/', '/scan/token-2022-mint', '/lab'] as const;
const WIDTHS = [360, 768, 1440] as const;

test.use({ colorScheme: 'light' });

for (const path of PAGES) {
  for (const width of WIDTHS) {
    test(`${path} looks the same at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page).toHaveScreenshot(
        `${path === '/' ? 'home' : path.slice(1).replaceAll('/', '-')}-${String(width)}.png`,
        { animations: 'disabled', maxDiffPixelRatio: 0.01 },
      );
    });
  }
}
