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

test("switching from the national Tidal map opens Argo on its latest date, not the store's starting date", async ({
  page,
  productPage,
}) => {
  await productPage.goto('/product/tidal-currents/speed?region=Aust');
  await expect(page.getByAltText('tidalCurrents-spd data')).toHaveAttribute('src', new RegExp(`${nationalMap}$`));
  await expect(productPage.selectedDate).toHaveText('2026');
  const argoDates: (string | null)[] = [];
  page.on('framenavigated', (frame) => {
    if (frame !== page.mainFrame()) return;
    const url = new URL(frame.url());
    if (url.pathname === '/product/argo') argoDates.push(url.searchParams.get('date'));
  });
  const profilesForLatest = page.waitForRequest((request) => request.url().endsWith(`/profiles/map/${argoLatest}`));

  await productPage.switchProductViaDropdown('Argo');

  await expect(productPage.selectedDate).toHaveText('30 Nov 2026');
  await expect.poll(() => productPage.getSearchParamFromURL('date')).toBe(argoLatest);
  expect(new URL(productPage.url()).pathname).toBe('/product/argo');
  await profilesForLatest;
  expect(argoDates[0]).toBe(argoLatest);
});

test("corrects an Argo product link with a date after Argo's latest date", async ({ page, productPage }) => {
  const profilesForLatest = page.waitForRequest((request) => request.url().endsWith(`/profiles/map/${argoLatest}`));

  await productPage.goto(`/product/argo?region=Aust&date=${yesterday}`);

  await expect(productPage.selectedDate).toHaveText('30 Nov 2026');
  await expect.poll(() => productPage.getSearchParamFromURL('date')).toBe(argoLatest);
  expect(productPage.getSearchParamFromURL('region')).toBe('Aust');
  await profilesForLatest;
});
