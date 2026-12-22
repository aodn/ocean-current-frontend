import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/base-test';

const tracks = '/product/seal-ctd/tracks?region=POLAR&date=20220225';
const detail = '/product/seal-ctd-tags/10days?sealId=Q9901578&region=POLAR&date=20220225';

test.beforeEach(async ({ productPage }) => {
  const { page } = productPage;
  const productId = 'sealCtd-sealTracks';
  const region = 'POLAR';
  const path = '/AATAMS/POLAR/tracks';
  await page.route('**/api/v1/metadata/image-list/sealCtd-sealTracks?*', (route) =>
    route.fulfill({ json: [{ productId, region, path, files: [{ name: '20220225.gif' }] }] }),
  );
  await page.route('**/api/v1/metadata/latest-dates/sealCtd-*', (route) =>
    route.fulfill({
      json: {
        productId: route.request().url().split('/').pop(),
        regionLatestDates: [{ region, path, latestDate: '20220225' }],
      },
    }),
  );
  // Use the measured seal position and place a synthetic Argo neighbour 15 source pixels away.
  await page.route('**/AATAMS/POLAR/tracks/20220225.gif', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="780">
        <circle cx="578" cy="122" r="5" fill="magenta"/>
        <circle cx="563" cy="122" r="5" fill="cyan"/>
      </svg>`,
    }),
  );
  await page.route('**/AATAMS/POLAR/tag_html/tracks_20220225.txt', (route) =>
    route.fulfill({
      contentType: 'text/plain',
      body: `SealCTD 0.49684 0.61899 Q9901578
Argo 0.46135 0.61899 1901831 235 aoml R1901831_235.nc`,
    }),
  );
  await page
    .context()
    .route('**/product/seal-ctd-tags/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Seal detail' }));
  await productPage.goto(tracks);
  await expect(page.getByRole('link', { name: 'Seal tag Q9901578' })).toBeAttached();
});

async function selectSeal(page: Page, touch: boolean, offsetX = 0) {
  await expect(page.getByRole('link', { name: 'Seal tag Q9901578' })).toHaveAttribute('coords', touch ? /,12$/ : /,8$/);
  const image = page.getByRole('img', { name: 'Argo and Seal locations in POLAR' });
  await image.scrollIntoViewIfNeeded();
  const marker = () =>
    image.evaluate((element, offset) => {
      const box = element.getBoundingClientRect();
      const scale = Math.min(box.width / 750, box.height / 780);
      const x = box.left + box.width / 2 + (578 - 375) * scale + offset;
      const y = box.top + box.height / 2 + (122 - 390) * scale;
      return { x, y, target: document.elementFromPoint(x, y)?.tagName };
    }, offsetX);

  // The sidebar can resize the image after the first render.
  await expect.poll(async () => (await marker()).target).toBe('AREA');
  const { x, y } = await marker();
  const [tab] = await Promise.all([
    page.waitForEvent('popup'),
    touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y),
  ]);
  await expect(tab).toHaveURL(detail);
  await tab.close();
  await expect(page).toHaveURL(tracks);
}

test('clicking a seal opens its detail when the POLAR image has horizontal margins', async ({ productPage }) => {
  await selectSeal(productPage.page, false, 7);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tapping the same seal before and after rotation opens the correct detail', async ({ productPage }) => {
    const { page } = productPage;
    // The Argo area comes first in the image map and overlaps the seal on touch screens.
    await selectSeal(page, true);
    await selectSeal(page, true, 10);
    await page.setViewportSize({ width: 844, height: 390 });
    await selectSeal(page, true);
  });
});
