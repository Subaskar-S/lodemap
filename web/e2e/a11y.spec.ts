import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WALLET = '5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF';

const ROUTES = [
  '/',
  '/scan/token-2022-mint',
  '/scan/token-2022-mint/finding/LODE-MINT-001',
  `/scan/live?address=${WALLET}&cluster=mainnet-beta`,
  '/scan/live?address=11111111111111111111111111111111&cluster=mainnet-beta',
  '/scan/live?address=not-an-address',
  '/lab',
  '/method',
  '/about',
  '/no-such-page',
];

for (const colorScheme of ['light', 'dark'] as const) {
  for (const route of ROUTES) {
    test(`axe finds no WCAG A or AA violation on ${route} (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        result.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ') ?? ''}`),
      ).toEqual([]);
    });
  }
}
