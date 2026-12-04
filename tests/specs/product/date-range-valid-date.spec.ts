import { expect, test } from '../../fixtures/base-test';

/**
 * Pages that pick from a date range write a date outside the range back to the URL. A valid date
 * must stay as it is.
 */
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 4, 10, 0));
});

for (const { name, path, shown } of [
  { name: 'the FishSOOP finder', path: '/product/fish-soop/regional-profiles?date=20251001', shown: '01 Oct 2025' },
  { name: 'a product map with no region', path: '/product/six-day-sst/sst?date=20261120', shown: '20 Nov 2026' },
]) {
  test(`keeps a valid date on ${name}`, async ({ productPage }) => {
    await productPage.goto(path);

    await expect(productPage.selectedDate).toHaveText(shown);
    expect(productPage.url()).toContain(path);
  });
}

test('writes a future date on a product map with no region as today', async ({ productPage }) => {
  await productPage.goto('/product/six-day-sst/sst?date=20261210');

  await expect(productPage.selectedDate).toHaveText('04 Dec 2026');
  await expect.poll(() => productPage.getSearchParamFromURL('date')).toBe('20261204');
});
