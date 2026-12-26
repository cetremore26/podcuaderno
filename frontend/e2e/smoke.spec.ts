import { expect, test } from './support/csp';

test('home page shows the product name', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Podcuaderno' })).toBeVisible();
  await expect(page).toHaveTitle(/Podcuaderno/);
});

test('the page is cross-origin isolated, so the voice can use threads (ADR-0021)', async ({
  page,
}) => {
  const response = await page.goto('/');

  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(
    await page.evaluate(
      () => (globalThis as unknown as { crossOriginIsolated: boolean }).crossOriginIsolated,
    ),
  ).toBe(true);
});
