import { test, expect } from '../../fixtures/base-test';

// The disable detection in ProductSidebar reads `searchParams.get('region')` and
// disables the Buoy Timeseries button when the value is exactly 'Au'.
//
// Two URL building concerns must stay in sync:
//   1. The wave product default: /product/surface-waves/wave?region=Au
//   2. The buoy click URL:       buildBuoyTimeseriesImagePath → ?region=<buoy_title>
//
// If either param name or the wave default value changes, the tests below will fail,
// making the coupling explicit and catching the regression.

test.describe('Surface Waves — sub-product option buttons', () => {
  test.beforeEach(async ({ mockApi }) => {
    await mockApi.useSurfaceWavesMocks();
  });

  test('Buoy Timeseries button is disabled before any buoy point is selected (region=Au)', async ({ productPage }) => {
    await productPage.goto('/product/surface-waves/wave?region=Au');

    await expect(productPage.buoyTimeseriesButton).toBeDisabled();
  });

  test('Map button stays enabled before any buoy point is selected', async ({ productPage }) => {
    await productPage.goto('/product/surface-waves/wave?region=Au');

    await expect(productPage.mapButton).not.toBeDisabled();
  });

  test('Buoy Timeseries button is disabled when no region param is present', async ({ productPage }) => {
    // Arriving via redirect (e.g. /product/surface-waves → /product/surface-waves/wave)
    // does not append ?region=Au, so region is null — treated the same as Au.
    await productPage.goto('/product/surface-waves/wave');

    await expect(productPage.buoyTimeseriesButton).toBeDisabled();
  });

  test('both buttons are enabled once a buoy region is active', async ({ productPage }) => {
    // Navigating here simulates what happens after a user clicks a buoy circle.
    // The region param is set to a buoy title (not 'Au'), so both buttons unlock.
    await productPage.goto('/product/surface-waves/buoy-timeseries?region=Maria_Island&date=2024010100');

    await expect(productPage.mapButton).not.toBeDisabled();
    await expect(productPage.buoyTimeseriesButton).not.toBeDisabled();
  });

  test('Map returns from Maria Island to Australia at the same date and hour', async ({ productPage }) => {
    const { page, buoyMapImage } = productPage;
    const date = '2026041300';
    const australiaUrl = `/product/surface-waves/wave?region=Au&date=${date}`;
    const mapImagePath = `/storage/WAVES/y2026/m04/${date}.gif`;

    await page.route('**/api/v1/metadata/image-list/surfaceWaves-*?*', (route) =>
      route.fulfill({ json: [{ files: [{ name: `${date}.gif` }, { name: '2026041302.gif' }] }] }),
    );

    await productPage.goto(australiaUrl);
    await expect(buoyMapImage).toHaveAttribute('src', mapImagePath);
    await expect(buoyMapImage).toHaveJSProperty('naturalWidth', 800);
    await productPage.clickBuoy('Maria_Island');

    await expect(page).toHaveURL(`/product/surface-waves/buoy-timeseries?region=Maria_Island&date=${date}`);
    await expect(productPage.productImage).toHaveJSProperty('naturalWidth', 800);

    const sidebarMap = page.locator('#sidebar-mini-map');
    const existingSidebarMap = await sidebarMap.elementHandle();
    await productPage.mapButton.click();

    await expect(page).toHaveURL(australiaUrl);
    await expect(buoyMapImage).toBeVisible();
    await expect(buoyMapImage).toHaveAttribute('src', mapImagePath);
    await expect(buoyMapImage).toHaveJSProperty('naturalWidth', 800);
    await expect(productPage.buoyTimeseriesButton).toBeDisabled();
    expect(await existingSidebarMap?.evaluate((map) => map.isConnected)).toBe(true);
  });

  test('disabled button opacity does not change on hover', async ({ productPage }) => {
    await productPage.goto('/product/surface-waves/wave?region=Au');

    const button = productPage.buoyTimeseriesButton;
    await expect(button).toBeDisabled();

    const opacityBefore = await button.evaluate((el) => parseFloat(window.getComputedStyle(el).opacity));

    await button.hover({ force: true });

    const opacityAfter = await button.evaluate((el) => parseFloat(window.getComputedStyle(el).opacity));

    expect(opacityAfter).toBe(opacityBefore);
  });
});
