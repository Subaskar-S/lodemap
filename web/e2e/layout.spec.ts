import { expect, test } from '@playwright/test';

const WIDTHS = [360, 768, 1440];
const ROUTES = ['/', '/scan/token-2022-mint', '/lab', '/method', '/about'];

for (const width of WIDTHS) {
  for (const route of ROUTES) {
    test(`${route} does not scroll sideways at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

test('no page logs a console error in the production build', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const route of ROUTES) await page.goto(route);
  expect(errors).toEqual([]);
});
