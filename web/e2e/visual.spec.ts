import { expect, test } from '@playwright/test';
// Pixel baselines depend on the operating system's font rendering and the browser build. The
// `-darwin` files are made on the maintainer's Mac (`pnpm e2e:visual`). The `-linux` files are made
// and checked in the pinned Playwright container (see `docs/visual-baselines.md` and the `visual`
// CI job), so a change of runner image cannot break them.
const PAGES = ['/', '/scan/token-2022-mint', '/lab'] as const;
const WIDTHS = [360, 768, 1440] as const;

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
