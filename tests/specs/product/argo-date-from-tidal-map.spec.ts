import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/base-test';

const argoLatest = '20261130';
// The date store starts on yesterday, and the undated national Tidal map never replaces it
const yesterday = '20261203';
const nationalMap = '/tides/tidemapindex.gif';

test.beforeEach(async ({ page, mockApi }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 4, 10, 0));
  await mockApi.useArgoMocks(argoLatest);
  // The national map has no indexed maps
  await page.route('**/metadata/image-list/tidalCurrents-spd?region=Aust', (route) => route.fulfill({ json: [] }));
  await page.route(`**${nationalMap}`, (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
    }),
  );
});

/** Records every date the Argo URL has, including ones that are replaced straight away. */
const watchArgoDates = (page: Page) =>
  page.evaluate(() => {
    const dates: (string | null)[] = [];
    Object.assign(window, { argoDates: dates });
    new MutationObserver(() => {
      if (!location.pathname.includes('/argo')) return;
      const date = new URLSearchParams(location.search).get('date');
      if (dates.at(-1) !== date || !dates.length) dates.push(date);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  });

test("switching from the national Tidal map opens Argo on its latest date, not the store's starting date", async ({
  page,
  productPage,
}) => {
  await productPage.goto('/product/tidal-currents/speed?region=Aust');
  await expect(page.getByAltText('tidalCurrents-spd data')).toHaveAttribute('src', new RegExp(`${nationalMap}$`));
  await expect(productPage.selectedDate).toHaveText('2026');
  await watchArgoDates(page);
  const profilesForLatest = page.waitForRequest((request) => request.url().endsWith(`/profiles/map/${argoLatest}`));

  await productPage.switchProductViaDropdown('Argo');

  await expect(productPage.selectedDate).toHaveText('30 Nov 2026');
  await expect.poll(() => productPage.getSearchParamFromURL('date')).toBe(argoLatest);
  expect(new URL(productPage.url()).pathname).toBe('/product/argo');
  await profilesForLatest;
  const argoDates = await page.evaluate(() => (window as unknown as { argoDates: (string | null)[] }).argoDates);
  expect(argoDates).not.toContain(yesterday);
});

test("corrects an Argo product link with a date after Argo's latest date", async ({ page, productPage }) => {
  const profilesForLatest = page.waitForRequest((request) => request.url().endsWith(`/profiles/map/${argoLatest}`));

  await productPage.goto(`/product/argo?region=Aust&date=${yesterday}`);

  await expect(productPage.selectedDate).toHaveText('30 Nov 2026');
  await expect.poll(() => productPage.getSearchParamFromURL('date')).toBe(argoLatest);
  expect(productPage.getSearchParamFromURL('region')).toBe('Aust');
  await profilesForLatest;
});
