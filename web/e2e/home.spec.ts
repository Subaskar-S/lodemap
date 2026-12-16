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
  const duration = await page
    .getByRole('link', { name: 'About' })
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(duration).toBe('0.15s');
});
