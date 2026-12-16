import { expect, test } from '@playwright/test';

test('the home page says what Lodemap does before anything else', async ({ page }) => {
  await page.goto('/');
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toContainText('Scan a Solana address');
  await expect(page.getByText('Which keys control it')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan address' })).toBeVisible();
});

test('the four ways to use Lodemap are on the home page, with the state of each', async ({
  page,
}) => {
  await page.goto('/');
  for (const name of ['Website', 'Command line', 'GitHub Action', 'HTTP API']) {
    await expect(page.getByRole('group', { name })).toBeVisible();
  }
  await expect(page.getByText('Tested locally, not yet run on GitHub')).toBeVisible();
  await expect(page.getByText('Hosted API needs a token')).toBeVisible();
});

test('a command can be copied and the button confirms it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy Command line example' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('cargo run --release -p lodemap-cli -- scan <ADDRESS>');
});

test('the header marks the page you are on', async ({ page }) => {
  await page.goto('/lab');
  await expect(page.getByRole('link', { name: 'PQ lab' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'Scan', exact: true })).not.toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('a recorded report explains how to read the authority map and switches views', async ({
  page,
}) => {
  await page.goto('/scan/token-2022-mint');
  await expect(page.getByText('How to read it')).toBeVisible();
  await page.getByRole('tab', { name: 'Table view' }).click();
  await expect(page.getByRole('table', { name: /Authorities of this address/ })).toBeVisible();
});

test('links and buttons change on hover with a transition', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on');
  const duration = await page
    .getByRole('link', { name: 'About' })
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(duration).toBe('0.15s');
});

test('on a wide screen the inspector follows the map and the table, with no drawer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/scan/token-2022-mint');
  const inspector = page.getByRole('region', { name: /^Details of LODE-/ });
  await expect(inspector).toBeVisible();
  await expect(inspector.getByText(/× .* ÷ 10,000² = /)).toBeVisible();
  const before = await inspector.getAttribute('aria-label');
  await page.getByRole('button', { name: /^LODE-FRZ-001, .*Show details/ }).click();
  await expect(page.getByRole('region', { name: 'Details of LODE-FRZ-001' })).toBeVisible();
  expect(before).not.toBe('Details of LODE-FRZ-001');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^LODE-FRZ-001, .*Show details/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('on a narrow screen there is no inspector and a click opens the drawer', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto('/scan/token-2022-mint');
  await expect(page.getByRole('region', { name: /^Details of LODE-/ })).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Evidence for LODE-MINT-001/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the limit switch moves the comparison from the legacy to the version 1 limit', async ({
  page,
}) => {
  await page.goto('/');
  const summary = page.getByText(/Signature alone:/);
  await expect(summary).toContainText('1,232 B');
  await page.getByRole('radio', { name: /Transaction v1 limit/ }).check({ force: true });
  await expect(summary).toContainText('4,096 B');
  await expect(summary).toContainText('2 of 3');
});

test('the method page calculator recomputes a score from the formula', async ({ page }) => {
  await page.goto('/method');
  const result = page.getByRole('status').filter({ hasText: '÷ 10,000²' });
  await expect(result).toContainText('9,000 × 8,500 × 10,000 ÷ 10,000² = 76.5');
  await page.getByLabel('Who controls it').selectOption('direct-key');
  await expect(result).toContainText('= 90.0');
  await page.getByLabel('Role of the authority').selectOption('wallet-key');
  await page.getByLabel('SOL balance that was read').selectOption('10000');
  await expect(result).toContainText('8,000 × 10,000 × 10,000 ÷ 10,000² = 80.0');
});

test('the first paint never fades from the wrong theme', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { seen: Set<string> }).seen = seen;
    const t0 = performance.now();
    const tick = () => {
      const select = document.querySelector('select');
      // Sample only once the theme script has run, which is before the first paint.
      if (select && document.documentElement.hasAttribute('data-theme')) {
        seen.add(getComputedStyle(select).backgroundColor);
      }
      if (performance.now() - t0 < 1200) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.goto('/');
  await page.waitForTimeout(1300);
  const colours = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
  expect(colours).toEqual(['rgb(10, 27, 31)']);
});

test('the PQ lab compares the schemes in cards and shows one model at a time', async ({ page }) => {
  await page.goto('/lab');
  await expect(page.getByRole('group', { name: 'Falcon-512 (draft)' })).toContainText(
    'Smallest signature',
  );
  await expect(page.getByRole('group', { name: 'Ed25519' })).toContainText(
    'Today, not post-quantum',
  );
  await expect(page.getByRole('heading', { name: /^Model A:/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Model C' }).click();
  await expect(page.getByRole('heading', { name: /^Model C:/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Model A:/ })).toHaveCount(0);
});
