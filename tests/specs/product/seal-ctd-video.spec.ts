import { test, expect } from '../../fixtures/base-test';

const region = 'POLAR';
const date = '20250601';
const path = `/AATAMS/${region}/tracks`;

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/metadata/image-list/sealCtd-*', (route) => {
    const productId = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({ json: [{ productId, region, path, files: [{ name: `${date}.gif` }] }] });
  });
  await page.route('**/api/v1/metadata/latest-dates/sealCtd-*', (route) => {
    const productId = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({ json: { productId, regionLatestDates: [{ region, path, latestDate: date }] } });
  });
  await page.route('**/AATAMS/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('.gif')) {
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="750" height="780"/>',
      });
    }
    // Only the yearly movie for the selected region exists.
    if (url.endsWith(`${path}/tracks_2025.mp4`)) {
      return route.fulfill({ path: 'tests/mocks/data/glider-animation.mp4', contentType: 'video/mp4' });
    }
    return route.fulfill({ status: 404 });
  });
  await page.route('**/profiles/map/*', (route) => route.fulfill({ status: 404 }));
});

test('plays the yearly movie, returns to the map, and leaves video when switching to Timeseries', async ({
  productPage,
}) => {
  const { page } = productPage;
  await productPage.goto(`/product/seal-ctd/tracks?region=${region}&date=${date}`);
  const map = page.getByRole('img', { name: `Argo and Seal locations in ${region}` });
  const toggle = productPage.getButton('Toggle video');
  const video = page.locator('video');
  await expect(map).toBeVisible();

  const movieRequest = page.waitForRequest('**/*.mp4');
  await toggle.click();
  expect(new URL((await movieRequest).url()).pathname).toBe(`/resource${path}/tracks_2025.mp4`);
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(2);

  await toggle.click();
  await expect(video).toHaveCount(0);
  await expect(map).toBeVisible();

  await toggle.click();
  await expect(video).toBeVisible();
  await page.getByText('Timeseries (Temperature)', { exact: true }).locator('visible=true').first().click();
  await expect(page).toHaveURL(/\/product\/seal-ctd\/timeseries-temperature/);
  await expect(video).toHaveCount(0);
  await expect(toggle).toBeDisabled();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});
