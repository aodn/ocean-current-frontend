import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/base-test';

const station = 'UTas_ARENA_CW1';
const mapDate = '202604010130';
const mapFolder = 'tides/Bass_spd/2026';
const stationPath = `/product/tidal-currents/speed?region=Bass&point=${station}&date=`;
const gif = {
  contentType: 'image/gif',
  body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
};

const mockMonthplots = (page: Page, names: string[], status = 200) =>
  page.route('**/metadata/image-list/tidalCurrents-monthplots?region=*', (route) =>
    route.fulfill({ status, json: [{ path: '/tides/monthplots', files: names.map((name) => ({ name })) }] }),
  );

const mockMap = (page: Page, status = 200) =>
  page.route('**/metadata/image-list/tidalCurrents-spd?region=Bass', (route) =>
    route.fulfill({ status, json: [{ path: mapFolder, files: [{ name: `${mapDate}.gif` }] }] }),
  );

const stationImage = new RegExp(`tides/monthplots/${station}_202603\\.gif$`);

test.beforeEach(async ({ page }) => {
  // Images load straight from the legacy domain, not through the /resource proxy.
  await page.route('**/tides/**/*.gif', (route) => route.fulfill(gif));
});

test('opens the March image when a station on an April map has no April image', async ({ page, productPage }) => {
  await mockMap(page);
  await mockMonthplots(page, [`${station}_202603.gif`, `${station}_island_202604.gif`, `${station}_202601.gif`]);
  await page.route('**/resource/**/*.txt', (route) =>
    route.fulfill({
      body: `<area shape="rect" coords="0 0 1 1" href="../../monthplots/${station}_202604.html" alt="CW1" title="CW1">`,
    }),
  );

  await productPage.goto(`/product/tidal-currents/speed?region=Bass&date=${mapDate}`);
  await page.locator('map[name="tidal-currents-map"] area').dispatchEvent('click');

  await expect(page.getByAltText('tidalCurrents-spd data')).toHaveAttribute('src', stationImage);
  await expect(productPage.selectedDate).toHaveText('Mar 2026');
  expect(productPage.getSearchParamFromURL('date')).toBe('202603');
  expect(productPage.getSearchParamFromURL('point')).toBe(station);
  await expect(productPage.dateNextButton).toBeDisabled();

  // The substitution replaced the April entry, so going back returns to the map.
  await page.goBack();
  await expect(page.getByAltText('tidalCurrents-spd data')).toHaveAttribute(
    'src',
    new RegExp(`${mapFolder}/${mapDate}\\.gif$`),
  );
  expect(productPage.getSearchParamFromURL('date')).toBe(mapDate);
});

test('keeps the requested month when the station has it', async ({ page, productPage }) => {
  await mockMap(page);
  await mockMonthplots(page, [`${station}_202604.gif`, `${station}_202603.gif`]);

  await productPage.goto(stationPath + '202603');

  await expect(page.getByAltText('tidalCurrents-spd data')).toHaveAttribute('src', stationImage);
  expect(productPage.getSearchParamFromURL('date')).toBe('202603');
  await expect(productPage.dateNextButton).toBeEnabled();
});

test('resolves a station when the map list is unavailable', async ({ page, productPage }) => {
  await mockMap(page, 404);
  await mockMonthplots(page, [`${station}_202603.gif`]);

  await productPage.goto(stationPath + mapDate);

  await expect(page.getByAltText('tidalCurrents-spd data')).toHaveAttribute('src', stationImage);
  await expect(productPage.selectedDate).toHaveText('Mar 2026');
  expect(productPage.getSearchParamFromURL('date')).toBe('202603');
});

for (const [name, files, status] of [
  ['the list is empty', [], 200],
  ['only similar stations match', [`${station}_island_202603.gif`], 200],
  ['the request fails', [], 404],
] as const) {
  test(`shows no data when ${name}`, async ({ page, productPage }) => {
    const requested: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    await mockMap(page);
    await mockMonthplots(page, [...files], status);

    await productPage.goto(stationPath + '202604');

    await expect(productPage.productNotAvailableError).toBeVisible();
    await expect(productPage.selectedDate).toHaveText('Apr 2026');
    await expect(productPage.datePreviousButton).toBeDisabled();
    await expect(productPage.dateNextButton).toBeDisabled();
    await expect(productPage.resetDateButton).toBeDisabled();
    expect(productPage.getSearchParamFromURL('date')).toBe('202604');
    expect(requested.filter((url) => url.includes('/tides/monthplots/'))).toEqual([]);
  });
}

test('shows no data without trying older months when the resolved image fails to load', async ({
  page,
  productPage,
}) => {
  const requested = new Set<string>();
  await mockMap(page);
  await mockMonthplots(page, [`${station}_202602.gif`, `${station}_202603.gif`]);
  await page.route('**/tides/monthplots/*.gif', (route) => {
    requested.add(route.request().url().split('/').pop()!);
    return route.fulfill({ status: 404 });
  });

  await productPage.goto(stationPath + '202604');

  await expect(productPage.productNotAvailableError).toBeVisible();
  expect(productPage.getSearchParamFromURL('date')).toBe('202603');
  expect([...requested]).toEqual([`${station}_202603.gif`]);
});
