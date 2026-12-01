import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/base-test';

const files = ['202611240900', '202611241000', '202611241100', '202704020100'];
const closest = '202611241100';
const nationalMap = '/tides/tidemapindex.gif';
const tidalImage = (page: Page) => page.getByAltText('tidalCurrents-spd data');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 24, 10, 40));
  await page.route('**/metadata/image-list/**', (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    const region = searchParams.get('region');
    if (!pathname.includes('tidalCurrents')) {
      const date = pathname.includes('surfaceWaves') ? '2026112000' : '20261120';
      return route.fulfill({ json: [{ path: '/', files: [{ name: `${date}.gif` }] }] });
    }
    return route.fulfill({
      json:
        region === 'Aust'
          ? []
          : [{ path: `tides/${region}_spd/2026`, files: files.map((name) => ({ name: `${name}.gif` })) }],
    });
  });
  // Maps that are not indexed are missing on the server too
  await page.route(/\.gif$|BuoyTS\.png$/, (route) => {
    const url = route.request().url();
    const isTidal = url.includes('/tides/');
    if (isTidal && !url.endsWith(nationalMap) && !files.some((name) => url.endsWith(`/${name}.gif`))) {
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
    });
  });
  await page.route('**/resource/**/*.txt', (route) => route.fulfill({ body: '' }));
});

/** Records every URL date and any not-available error, including ones that only flash up. */
const watchTransitions = (page: Page) =>
  page.evaluate(() => {
    const seen = { dates: [] as (string | null)[], hasError: false };
    Object.assign(window, { seen });
    new MutationObserver(() => {
      if (location.pathname.includes('tidal-currents')) {
        const date = new URLSearchParams(location.search).get('date');
        if (seen.dates.at(-1) !== date || !seen.dates.length) seen.dates.push(date);
      }
      if (document.body.innerText.includes('is not available for this product')) seen.hasError = true;
    }).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  });
const getTransitions = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { dates: (string | null)[]; hasError: boolean } }).seen);

for (const entry of ['navbar', 'product switcher']) {
  test(`enters from the ${entry} on the undated national map, then selects the map closest to now`, async ({
    page,
    productPage,
  }) => {
    await productPage.goto('/product/six-day-sst/sst?region=SE&date=20261120');
    await expect(productPage.selectedDate).toHaveText('20 Nov 2026');
    await watchTransitions(page);

    if (entry === 'navbar') await productPage.navbar.clickMenuItem('inWater', 'Tidal Currents');
    else await productPage.switchProductViaDropdown('Tidal Currents');

    await expect(tidalImage(page)).toHaveAttribute('src', new RegExp(`${nationalMap}$`));
    await expect(productPage.selectedDate).toHaveText('2026');
    await expect(productPage.resetDateButton).toBeDisabled();
    expect(productPage.getSearchParamFromURL('region')).toBe('Aust');
    expect(await getTransitions(page)).toEqual({ dates: [null], hasError: false });

    await page.locator('area[title="Bass"]').dispatchEvent('click');

    await expect(tidalImage(page)).toHaveAttribute('src', new RegExp(`/tides/Bass_spd/2026/${closest}\\.gif$`));
    expect(productPage.getSearchParamFromURL('date')).toBe(closest);
    await expect(productPage.selectedDate).toHaveText('24 Nov 2026 11:00');
    expect(await getTransitions(page)).toEqual({ dates: [null, closest], hasError: false });
  });
}

test('resolves an undated regional link, and reset still selects the furthest prediction', async ({
  page,
  productPage,
}) => {
  await productPage.goto('/product/tidal-currents/speed?region=Bass');

  await expect(tidalImage(page)).toHaveAttribute('src', new RegExp(`/${closest}\\.gif$`));
  expect(productPage.getSearchParamFromURL('date')).toBe(closest);

  await productPage.resetDateButton.click();

  await expect(tidalImage(page)).toHaveAttribute('src', /\/202704020100\.gif$/);
  expect(productPage.getSearchParamFromURL('date')).toBe('202704020100');
});

test('shows no data without inventing a date when an undated region has no maps', async ({ page, productPage }) => {
  await page.route('**/metadata/image-list/tidalCurrents-spd?region=Bass', (route) => route.fulfill({ json: [] }));
  await productPage.goto('/product/tidal-currents/speed?region=Bass');

  await expect(productPage.productNotAvailableError).toBeVisible();
  expect(productPage.getSearchParamFromURL('date')).toBeNull();
});

// Buoy timeseries keeps its date list while the product store still lags behind the new URL
test("does not write the previous product's date to the national map", async ({ page, productPage }) => {
  await productPage.goto('/product/surface-waves/buoy-timeseries?region=Cape-Sorell&date=2026112000');
  await expect(productPage.selectedDate).toHaveText('20 Nov 2026 00:00');
  await watchTransitions(page);

  await productPage.navbar.clickMenuItem('inWater', 'Tidal Currents');

  await expect(tidalImage(page)).toHaveAttribute('src', new RegExp(`${nationalMap}$`));
  expect(await getTransitions(page)).toEqual({ dates: [null], hasError: false });
});
