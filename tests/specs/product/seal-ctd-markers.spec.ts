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
  // The two extra floats beside Q9901578 exercise overlapping hit areas.
  await page.route('**/AATAMS/POLAR/tracks/20220225.gif', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="780">
        <circle cx="578" cy="122" r="5" fill="magenta"/>
        <circle cx="238" cy="185" r="5" fill="cyan"/>
        <circle cx="650" cy="315" r="5" fill="cyan"/>
        <circle cx="578" cy="137" r="5" fill="cyan"/>
        <circle cx="563" cy="122" r="5" fill="cyan"/>
      </svg>`,
    }),
  );
  await page.route('**/AATAMS/POLAR/tag_html/tracks_20220225.txt', (route) =>
    route.fulfill({
      contentType: 'text/plain',
      body: `SealCTD 0.49684 0.61899 Q9901578
Argo 0.46135 0.61899 1901832 235 aoml R1901832_235.nc
Argo 0.49684 0.5816 1901929 038 bodc R1901929_038.nc
Argo -0.33756 0.46534 1901928 038 bodc R1901928_038.nc
Argo 0.67508 0.14432 1901831 235 aoml R1901831_235.nc`,
    }),
  );
  await page.route('**/profiles/map/20220225', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<map name="imap">
        <area shape="rect" coords="87 349 92 355" href="../1901831/20220225_1901831_235.html">
        <area shape="rect" coords="97 325 102 331" href="../1901832/20220225_1901832_235.html">
      </map>`,
    }),
  );
  await page
    .context()
    .route('**/product/seal-ctd-tags/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Seal detail' }));
  await page
    .context()
    .route('**/product/argo?*', (route) => route.fulfill({ contentType: 'text/html', body: 'Argo profile' }));
  await productPage.goto(tracks);
  await expect(page.getByRole('link', { name: 'Argo wmoId 1901831' })).toBeAttached();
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

  test('missing profiles leave the map unchanged, even inside a seal hit area', async ({ productPage }) => {
    const { page } = productPage;
    const image = page.getByRole('img', { name: 'Argo and Seal locations in POLAR' });
    await image.scrollIntoViewIfNeeded();
    const box = await image.boundingBox();
    if (!box) throw new Error('Tracks image is hidden');
    // Pixel centres on the source GIF, independent of the tag projection.
    const scale = Math.min(box.width / 750, box.height / 780);
    const tap = (x: number, y: number) =>
      page.touchscreen.tap(box.x + box.width / 2 + (x - 375) * scale, box.y + box.height / 2 + (y - 390) * scale);
    const popups: string[] = [];
    page.on('popup', (popup) => popups.push(popup.url()));
    await expect(page.getByRole('link', { name: /Argo wmoId 190192[89]/ })).toHaveCount(0);
    await tap(238, 185);
    await tap(578, 137);
    await expect(page).toHaveURL(tracks);
    expect(popups).toEqual([]);
    const origin = new URL(productPage.url()).origin;
    const argo = origin + '/product/argo?wmoid=1901831&cycle=235&depth=0-2000m&date=20220225';
    await tap(650, 315);
    await expect.poll(() => popups).toEqual([argo]);
    await tap(578, 122);
    await expect.poll(() => popups).toEqual([argo, origin + detail]);
    await expect(page).toHaveURL(tracks);
  });
});
