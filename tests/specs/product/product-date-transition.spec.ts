import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/base-test';
import type { ProductPage } from '../../pages/ProductPage';

test.describe('Product Date Transition — Nearest Date Search (#318)', () => {
  test('TC-318-1: Switching from 6-day SST (DAY) to 4-hour SST (HOUR) resolves to a nearby date', async ({
    productPage,
  }) => {
    // Navigate directly to 4-hour SST with a DAY-format date (simulates product switch)
    // Use Au region (state level) which has broad 4h SST coverage
    await productPage.goto('/product/four-hour-sst/sst-filled?region=Au&date=20250220');

    const dateParam = await productPage.getDateParam();

    expect(dateParam).not.toBeNull();

    // The resolved date should be near Feb 20, 2025 (within ±20 days)
    const targetDate = new Date(2025, 1, 20); // Feb 20, 2025
    const actualDate = productPage.parseDateParam(dateParam!);
    const diffDays = Math.abs((actualDate.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBeLessThanOrEqual(20);
  });

  test('TC-318-2: Switching to ocean colour chl-a finds nearest date within ±5 days', async ({ productPage }) => {
    // Navigate to ocean colour chl-a with a date that may not exist
    // Using state-level (Au region) with DAY format
    await productPage.goto('/product/ocean-colour/chl-a?region=Au&date=20250220');

    const dateParam = await productPage.getDateParam();

    expect(dateParam).not.toBeNull();

    // The resolved date should be near Feb 20, 2025 (within ±5 days for chl-a)
    const targetDate = new Date(2025, 1, 20);
    const actualDate = productPage.parseDateParam(dateParam!);
    const diffDays = Math.abs((actualDate.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBeLessThanOrEqual(5);
  });

  test('TC-318-3: Switching between same-format products still finds nearest date', async ({ productPage }) => {
    // Navigate to 4h SST with a specific hourly date
    await productPage.goto('/product/four-hour-sst/sst-filled?region=Au&date=2025022012');

    const dateParam = await productPage.getDateParam();

    expect(dateParam).not.toBeNull();

    // Should be near Feb 20, 2025 (within ±20 days)
    const targetDate = new Date(2025, 1, 20);
    const actualDate = productPage.parseDateParam(dateParam!);
    const diffDays = Math.abs((actualDate.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBeLessThanOrEqual(20);
  });

  test('TC-318-4: Date is preserved when switching between sub-products', async ({ productPage }) => {
    // Start on 6-day SST with a specific date
    await productPage.goto('/product/six-day-sst/sst?region=Au&date=20250220');

    const initialDateParam = await productPage.getDateParam();
    expect(initialDateParam).not.toBeNull();

    // Switch to 6-day SST anomaly (same format, same dates available)
    await productPage.goto(`/product/six-day-sst/sst-anomaly?region=Au&date=${initialDateParam}`);

    const dateParam = await productPage.getDateParam();

    // Date should be preserved since both sub-products share the same date list
    expect(dateParam).toBe(initialDateParam);
  });

  test('TC-318-5: No error page shown after date transition', async ({ productPage }) => {
    // Navigate to 4h SST with a DAY-format date (product transition scenario)
    await productPage.goto('/product/four-hour-sst/sst-filled?region=Au&date=20250220');

    // Wait for date resolution and image loading
    await productPage.page.waitForTimeout(5000);

    // The "not available" error message should NOT be shown
    await expect(productPage.productNotAvailableError).not.toBeVisible();
  });

  test('TC-318-6: No React warnings about setState during render', async ({ productPage }) => {
    const consoleWarnings: string[] = [];
    productPage.page.on('console', (msg) => {
      if ((msg.type() === 'error' || msg.type() === 'warning') && msg.text().includes('Cannot update a component')) {
        consoleWarnings.push(msg.text());
      }
    });

    // Trigger a date format transition (DAY → HOUR)
    await productPage.goto('/product/four-hour-sst/sst-filled?region=Au&date=20250220');
    await productPage.page.waitForTimeout(3000);

    // Verify no "Cannot update a component while rendering" warnings
    const setStateDuringRenderWarnings = consoleWarnings.filter((w) => w.includes('Cannot update a component'));
    expect(setStateDuringRenderWarnings).toHaveLength(0);
  });
});

test.describe('Product Date Transition — 4h SST region switch (#374)', () => {
  // 4h SST map times are UTC. West-coast regions have maps at 00/04/08/12/16/20h, the others
  // (east coast and SA) at 02/06/10/14/18/22h.
  const WEST_HOURS = ['00', '04', '08', '12', '16', '20'];
  const EAST_HOURS = ['02', '06', '10', '14', '18', '22'];
  const hoursByRegion: Record<string, string[]> = {
    Ningaloo: WEST_HOURS,
    Brisbane: EAST_HOURS,
    Adelaide: EAST_HOURS,
  };
  const DAYS = ['20251130', '20251201', '20251202'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const PRODUCT_PATH = '/product/four-hour-sst';

  type Map = { region: string; date: string };

  // As the date picker shows it, e.g. 2025120106 → 01 Dec 2025 06:00
  const toDisplayDate = (date: string) =>
    `${date.slice(6, 8)} ${MONTHS[Number(date.slice(4, 6)) - 1]} ${date.slice(0, 4)} ${date.slice(8, 10)}:00`;

  const urlOf = ({ region, date }: Map, subProduct = 'sst-filled') =>
    `${PRODUCT_PATH}/${subProduct}?region=${region}&date=${date}`;

  test.beforeEach(async ({ page }) => {
    // 11am: the wall-clock rule for day-only dates would pick the 10h (east) or 12h (west) map
    await page.clock.setFixedTime(new Date(2025, 11, 8, 11, 0));
    // Every 4h SST sub-product has the same map times as the region
    await page.route('**/metadata/image-list/fourHourSst-*?*', (route) => {
      const url = new URL(route.request().url());
      const region = url.searchParams.get('region') ?? '';
      const productId = url.pathname.split('/').pop();
      const hours = hoursByRegion[region] ?? [];
      return route.fulfill({
        json: [
          { productId, region, path: region, files: DAYS.flatMap((d) => hours.map((h) => ({ name: `${d}${h}.gif` }))) },
        ],
      });
    });
    await page.route('**/resource/**.gif', (route) =>
      route.fulfill({
        contentType: 'image/gif',
        body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
      }),
    );
    // Record every URL write, to check that nothing rewrites the date after Back or Forward
    await page.addInitScript(() => {
      const writes: string[] = [];
      (window as unknown as { urlWrites: string[] }).urlWrites = writes;
      for (const method of ['pushState', 'replaceState'] as const) {
        const original = history[method].bind(history);
        history[method] = (data, unused, url) => {
          const params = new URL(url ?? location.href, location.href).searchParams;
          writes.push(`${method} ${params.get('region')} ${params.get('date')}`);
          return original(data, unused, url);
        };
      }
    });
  });

  const helpersFor = (page: Page, productPage: ProductPage) => {
    const currentMap = () => ({
      region: productPage.getSearchParamFromURL('region') ?? '',
      date: productPage.getSearchParamFromURL('date') ?? '',
    });
    return {
      currentMap,
      urlWrites: () => page.evaluate(() => (window as unknown as { urlWrites: string[] }).urlWrites.splice(0)),
      // A client-side push, as a minimap region click does, so the date lists stay cached
      switchTo: (region: string, subProduct?: string) =>
        page.evaluate(
          (url) => {
            window.history.pushState(null, '', url);
            window.dispatchEvent(new PopStateEvent('popstate'));
          },
          urlOf({ region, date: currentMap().date }, subProduct),
        ),
      expectMap: async ({ region, date }: Map, imageFolder = 'SST_Filled') => {
        await expect.poll(() => `${currentMap().region} ${currentMap().date}`).toBe(`${region} ${date}`);
        await expect(productPage.selectedDate).toHaveText(toDisplayDate(date));
        await expect(page.locator(`img[src*="/SST_4hr/${imageFolder}/${region}/${date}.gif"]`).first()).toBeAttached();
      },
    };
  };

  for (const [from, to] of [
    [
      { region: 'Brisbane', date: '2025120102' },
      { region: 'Ningaloo', date: '2025120100' },
    ],
    [
      { region: 'Brisbane', date: '2025120106' },
      { region: 'Ningaloo', date: '2025120104' },
    ],
    [
      { region: 'Brisbane', date: '2025120122' },
      { region: 'Ningaloo', date: '2025120120' },
    ],
    [
      { region: 'Adelaide', date: '2025120114' },
      { region: 'Ningaloo', date: '2025120112' },
    ],
  ]) {
    test(`TC-374-1: east to west, ${from.region} ${from.date} lands on the earlier map ${to.date}`, async ({
      page,
      productPage,
    }) => {
      const { switchTo, expectMap } = helpersFor(page, productPage);
      await productPage.goto(urlOf(from));
      await expectMap(from);

      await switchTo(to.region);
      await expectMap(to);
    });
  }

  for (const [from, to] of [
    [
      { region: 'Ningaloo', date: '2025120100' },
      { region: 'Brisbane', date: '2025120102' },
    ],
    [
      { region: 'Ningaloo', date: '2025120104' },
      { region: 'Brisbane', date: '2025120106' },
    ],
    [
      { region: 'Ningaloo', date: '2025120120' },
      { region: 'Brisbane', date: '2025120122' },
    ],
    // The paired map is on the same day, not the 22h map of the day before
    [
      { region: 'Ningaloo', date: '2025120200' },
      { region: 'Brisbane', date: '2025120202' },
    ],
    [
      { region: 'Ningaloo', date: '2025120112' },
      { region: 'Adelaide', date: '2025120114' },
    ],
  ]) {
    test(`TC-374-2: west to east, ${from.region} ${from.date} lands on the later map ${to.date}`, async ({
      page,
      productPage,
    }) => {
      const { switchTo, expectMap } = helpersFor(page, productPage);
      await productPage.goto(urlOf(from));
      await expectMap(from);

      await switchTo(to.region);
      await expectMap(to);
    });
  }

  test('TC-374-3: switching back and forth returns to the same maps without drifting', async ({
    page,
    productPage,
  }) => {
    const { switchTo, expectMap } = helpersFor(page, productPage);
    const brisbane = { region: 'Brisbane', date: '2025120106' };
    const ningaloo = { region: 'Ningaloo', date: '2025120104' };
    await productPage.goto(urlOf(brisbane));
    await expectMap(brisbane);

    for (let round = 0; round < 3; round++) {
      await switchTo('Ningaloo');
      await expectMap(ningaloo);
      await switchTo('Brisbane');
      await expectMap(brisbane);
    }
  });

  test('TC-374-4: Back and Forward return to the maps that were shown, without rewriting the URL', async ({
    page,
    productPage,
  }) => {
    const { switchTo, expectMap, urlWrites } = helpersFor(page, productPage);
    const brisbane = { region: 'Brisbane', date: '2025120106' };
    const ningaloo = { region: 'Ningaloo', date: '2025120104' };
    await productPage.goto(urlOf(brisbane));
    await expectMap(brisbane);
    await urlWrites(); // the router's own write on page load

    await switchTo('Ningaloo');
    await expectMap(ningaloo);
    // The resolved date replaces the pushed entry, so one Back returns to Brisbane
    expect(await urlWrites()).toEqual(['pushState Ningaloo 2025120106', 'replaceState Ningaloo 2025120104']);

    await page.goBack();
    await expectMap(brisbane);
    await page.waitForTimeout(1000); // give a stale date list the chance to rewrite the date
    await expectMap(brisbane);

    await page.goForward();
    await expectMap(ningaloo);
    await page.waitForTimeout(1000);
    await expectMap(ningaloo);
    expect(await urlWrites()).toEqual([]);
  });

  test('TC-374-5: switching region again after Back still lands on the paired map', async ({ page, productPage }) => {
    const { switchTo, expectMap } = helpersFor(page, productPage);
    const brisbane = { region: 'Brisbane', date: '2025120106' };
    const ningaloo = { region: 'Ningaloo', date: '2025120104' };
    await productPage.goto(urlOf(brisbane));

    await switchTo('Ningaloo');
    await expectMap(ningaloo);
    await page.goBack();
    await expectMap(brisbane);

    await switchTo('Ningaloo');
    await expectMap(ningaloo);
    await switchTo('Brisbane');
    await expectMap(brisbane);
  });

  test('TC-374-6: switching 4h SST sub-product in the same region keeps the map', async ({ page, productPage }) => {
    const { switchTo, expectMap, urlWrites } = helpersFor(page, productPage);
    const ningaloo = { region: 'Ningaloo', date: '2025120104' };
    await productPage.goto(urlOf(ningaloo));
    await expectMap(ningaloo);
    await urlWrites(); // the router's own write on page load

    await switchTo('Ningaloo', 'sst');
    await expectMap(ningaloo, 'SST');
    expect(new URL(productPage.url()).pathname).toBe(`${PRODUCT_PATH}/sst`);
    expect(await urlWrites()).toEqual(['pushState Ningaloo 2025120104']);
  });

  for (const [region, date] of [
    ['Brisbane', '2025120110'],
    ['Ningaloo', '2025120112'],
  ]) {
    test(`TC-374-7: a date without an hour still lands on the map nearest the clock (#318), ${region} ${date}`, async ({
      page,
      productPage,
    }) => {
      const { expectMap } = helpersFor(page, productPage);
      await productPage.goto(urlOf({ region, date: '20251201' }));

      await expectMap({ region, date });
    });
  }
});

test.describe('Daily to four-hour SST in Dongara (#440)', () => {
  test('an undated link resolves to the latest indexed Dongara map', async ({ page, productPage }) => {
    await page.route('**/metadata/image-list/fourHourSst-sstFilled?*', (route) =>
      route.fulfill({
        json: [
          {
            productId: 'fourHourSst-sstFilled',
            region: 'Dongara',
            path: 'Dongara',
            files: [{ name: '2026030100.gif' }, { name: '2026030112.gif' }],
          },
        ],
      }),
    );
    await page.route('**/Dongara/*.gif', (route) =>
      route.fulfill({
        contentType: 'image/gif',
        body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
      }),
    );
    await productPage.goto('/product/four-hour-sst/sst-filled?region=Dongara');
    await expect(productPage.selectedDate).toHaveText('01 Mar 2026 12:00');
    await expect(page.locator('img[src$="/SST_4hr/SST_Filled/Dongara/2026030112.gif"]').first()).toBeVisible();
    expect(productPage.getSearchParamFromURL('date')).toBe('2026030112');
  });

  for (const scenario of ['indexed', 'unindexed', 'missing'] as const) {
    test(`switches directly to the resolved map when midnight is ${scenario}`, async ({ page, productPage }) => {
      await page.clock.setFixedTime(new Date(2026, 2, 26, 11));
      const midnight = '2026030100';
      const expected = scenario === 'missing' ? '2026022808' : midnight;
      const hours = scenario === 'indexed' ? [midnight, '2026030112'] : ['2026022808', '2026030316'];
      await page.route('**/metadata/latest-dates/**', (route) => route.fulfill({ json: { regionLatestDates: [] } }));
      await page.route('**/metadata/image-list/**', async (route) => {
        const productId = new URL(route.request().url()).pathname.split('/').pop();
        const dates = productId === 'sixDaySst-sst' ? ['20260301'] : hours;
        await route.fulfill({
          json: [
            { productId, region: 'Dongara', path: 'Dongara', files: dates.map((date) => ({ name: date + '.gif' })) },
          ],
        });
      });
      await page.route('**/Dongara/*.gif', (route) => {
        const url = route.request().url();
        if (scenario === 'missing' && url.endsWith(midnight + '.gif')) {
          return route.fulfill({ status: 404 });
        }
        return route.fulfill({
          contentType: 'image/gif',
          body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
        });
      });
      await productPage.goto('/product/six-day-sst/sst?region=Dongara&date=20260301');
      await expect(productPage.selectedDate).toHaveText('01 Mar 2026');
      const maps = await page.evaluateHandle(() => {
        const seen = new Set<string>();
        new MutationObserver(() => {
          for (const img of document.images) {
            if (img.src.includes('/SST_4hr/SST_Filled/Dongara/')) seen.add(img.src.split('/').pop()!);
          }
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
        return seen;
      });
      await productPage.switchProductViaDropdown('Four-hour SST');
      await expect(productPage.selectedDate).toHaveText(
        scenario === 'missing' ? '28 Feb 2026 08:00' : '01 Mar 2026 00:00',
      );
      await expect(page.locator(`img[src$="/SST_4hr/SST_Filled/Dongara/${expected}.gif"]`).first()).toBeVisible();
      expect(productPage.getSearchParamFromURL('date')).toBe(expected);
      expect(await maps.evaluate((seen) => [...seen])).toEqual([expected + '.gif']);

      if (scenario === 'indexed') {
        const map = page.locator('img[src*="/SST_4hr/SST_Filled/Dongara/"]').first();
        const original = await map.elementHandle();
        await productPage.dateNextButton.click();
        await expect(map).toHaveAttribute('src', /2026030112\.gif$/);
        await expect(map).toHaveAttribute('alt', /2026030112$/);
        expect(await map.evaluate((image, previous) => image === previous, original)).toBe(true);
        await productPage.datePreviousButton.click();
        await expect(map).toHaveAttribute('src', /2026030100\.gif$/);
        expect(await map.evaluate((image, previous) => image === previous, original)).toBe(true);
      }

      if (scenario === 'unindexed') {
        await productPage.datePreviousButton.click();
        await expect(productPage.selectedDate).toHaveText('28 Feb 2026 08:00');
        await productPage.dateNextButton.click();
        await expect(productPage.selectedDate).toHaveText('01 Mar 2026 00:00');
      }
    });
  }
});
