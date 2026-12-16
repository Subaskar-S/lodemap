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
test('the sticky filters and inspector never slide over the findings card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/scan/token-2022-mint');
  const rail = page.getByLabel('Filters', { exact: true });
  const findings = page.locator('[data-slot="card"]', { hasText: 'Findings and evidence' }).last();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 150) {
    await page.evaluate((top) => {
      window.scrollTo(0, top);
    }, y);
    const a = await rail.boundingBox();
    const b = await findings.boundingBox();
    if (a && b) expect(a.y + a.height, `scrolled to ${String(y)} px`).toBeLessThanOrEqual(b.y + 1);
  }
});
