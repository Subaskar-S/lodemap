import { expect, test } from '@playwright/test';

const TOKEN_2022 = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo';
const SYSTEM_PROGRAM = '11111111111111111111111111111111';
const RATE_LIMITED = 'SysvarC1ock11111111111111111111111111111111';
const BROKEN = 'Stake11111111111111111111111111111111111111';
const SLOW = 'Vote111111111111111111111111111111111111111';

test('an address typed on the home page opens a scan with the cluster choice', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Cluster').selectOption('mainnet-beta');
  await page.getByLabel('Solana address').fill(TOKEN_2022);
  await page.getByRole('button', { name: 'Scan address' }).click();
  await expect(page).toHaveURL(/\/scan\/live\?address=2b1k.*&cluster=mainnet-beta/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(TOKEN_2022);
  await expect(page.getByText('Data: recorded')).toBeVisible();
  await expect(page.getByText('Recorded data.')).toBeVisible();
});

test('an invalid address is explained on the home page and not sent', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Solana address').fill('0abc');
  await page.getByRole('button', { name: 'Scan address' }).click();
  await expect(page.locator('p[role="alert"]')).toContainText('not a base58 character');
  await expect(page).toHaveURL('/');
});

test('the server checks the address again when the URL is typed by hand', async ({ page }) => {
  await page.goto('/scan/live?address=abc');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This is not a Solana address');
  await expect(page.locator('p[role="alert"]')).toBeVisible();
});

test('a missing account offers the other cluster', async ({ page }) => {
  await page.goto(`/scan/live?address=${SYSTEM_PROGRAM}&cluster=mainnet-beta`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('No account at this address');
  await page.getByRole('link', { name: 'Scan on devnet' }).click();
  await expect(page).toHaveURL(/cluster=devnet/);
});

test('a rate limit shows the wait time and a retry link', async ({ page }) => {
  await page.goto(`/scan/live?address=${RATE_LIMITED}`);
  await expect(page.getByText('Try again in 7 seconds.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Retry this scan' })).toBeVisible();
});

test('an API error is reported with its status', async ({ page }) => {
  await page.goto(`/scan/live?address=${BROKEN}`);
  await expect(page.getByText('HTTP 500')).toBeVisible();
});

test('a slow scan shows the loading state with a cancel link, then fails honestly', async ({
  page,
}) => {
  // The fake API answers this address after 1.5 s with no recorded report, so it ends as not found.
  await page.goto('/');
  await page.getByLabel('Solana address').fill(SLOW);
  await page.getByRole('button', { name: 'Scan address' }).click();
  await expect(page.getByRole('heading', { name: 'Scanning' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cancel and go back' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('max', '60');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('No account at this address');
});

test('the report can be downloaded as JSON', async ({ page }) => {
  await page.goto(`/scan/live?address=${TOKEN_2022}`);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JSON' }).click();
  expect((await download).suggestedFilename()).toBe(`lodemap-${TOKEN_2022}-mainnet-beta.json`);
});

test('on a narrow screen an evidence drawer links to the finding page', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto('/scan/token-2022-mint');
  await page
    .getByRole('button', { name: /^Evidence for LODE-MINT-001/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('link', { name: 'Open this finding on its own page' }).click();
  await expect(page).toHaveURL('/scan/token-2022-mint/finding/LODE-MINT-001');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mint authority');
  await expect(page.getByText('Recorded data.')).toBeVisible();
});

test('an unknown finding id is a 404', async ({ page }) => {
  const response = await page.goto('/scan/token-2022-mint/finding/LODE-NOPE-999');
  expect(response?.status()).toBe(404);
});
test('a download is an attachment with a safe name and the API content unchanged', async ({
  request,
}) => {
  const markdown = await request.get(
    `/scan/live/download?address=${TOKEN_2022}&cluster=devnet&format=markdown`,
  );
  expect(markdown.status()).toBe(200);
  expect(markdown.headers()['content-disposition']).toBe(
    `attachment; filename="lodemap-${TOKEN_2022}-devnet.md"`,
  );
  expect(markdown.headers()['x-content-type-options']).toBe('nosniff');
  expect(await markdown.text()).toContain(`Fake Markdown for ${TOKEN_2022}`);
  const cbom = await request.get(`/scan/live/download?address=${TOKEN_2022}&format=cbom`);
  expect(cbom.headers()['content-disposition']).toContain('.cbom.json"');
  expect(await cbom.text()).toContain('CycloneDX');
});
test('a download with a bad format or address is refused and a missing account is a 404', async ({
  request,
}) => {
  expect((await request.get(`/scan/live/download?address=${TOKEN_2022}&format=pdf`)).status()).toBe(
    400,
  );
  expect((await request.get('/scan/live/download?address=abc&format=json')).status()).toBe(400);
  expect(
    (await request.get(`/scan/live/download?address=${SYSTEM_PROGRAM}&format=json`)).status(),
  ).toBe(404);
});
test('a live example button on the home page opens a scan without typing', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Live example scans' });
  await nav.getByRole('link', { name: 'Scan token-2022 mint live' }).click();
  await expect(page).toHaveURL(/\/scan\/live\?address=2b1k.*&cluster=mainnet-beta/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(TOKEN_2022);
});
