import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/base-test';
import type { ProductPage } from '../../pages/ProductPage';
import { PRODUCT_FILE_REGEX } from '../../utils/constants/regex-patterns';

test.describe('SWOT GSLA', () => {
  test('SSH Au: image + Argo tags load, date controls + label present', async ({ productPage }) => {
    const sshHits = productPage.trackRequests(/DR_SWOT\/SSH\/Au\/20260426041646\.gif/);
    const tagHits = productPage.trackRequests(/DR_SWOT\/TAGS\/Au\/20260426041646\.txt/);

    await productPage.goto('/product/swot-gsla/ssh?region=Au&date=20260426041646');
    await productPage.page.waitForTimeout(4000);

    // No error page
    await expect(productPage.productNotAvailableError).not.toBeVisible();

    // Date controls present (SSH is date-navigable)
    await expect(productPage.dateNextButton).toBeVisible();
    await expect(productPage.resetDateButton).toBeVisible();

    // Display label for 26 Apr 2026 04:16 (seconds dropped in SECOND-format display)
    await productPage.expectContainsText('26 Apr 2026 04:16');

    // Real SSH image and Argo tags requested and 200
    await expect.poll(() => sshHits.length, { timeout: 10000 }).toBeGreaterThan(0);
    expect(
      sshHits.every((h) => h.status === 200),
      'SSH images 200',
    ).toBeTruthy();
    await expect.poll(() => tagHits.length, { timeout: 10000 }).toBeGreaterThan(0);
    expect(
      tagHits.every((h) => h.status === 200),
      'Argo tags 200',
    ).toBeTruthy();
  });

  test('SSH prev/next steps the date', async ({ productPage }) => {
    await productPage.goto('/product/swot-gsla/ssh?region=Au');
    await productPage.page.waitForTimeout(3000);

    const before = productPage.getSearchParamFromURL('date');
    await productPage.datePreviousButton.click();
    await productPage.page.waitForTimeout(2000);
    const after = productPage.getSearchParamFromURL('date');

    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(after).not.toBe(before);
    expect(Number(after)).toBeLessThan(Number(before));
  });

  test('SSH Tas (local region): image loads from DR_SWOT/SSH/Tas', async ({ productPage }) => {
    const sshHits = productPage.trackRequests(/DR_SWOT\/SSH\/Tas\/20260426055940\.gif/);

    await productPage.goto('/product/swot-gsla/ssh?region=Tas&date=20260426055940');
    await productPage.page.waitForTimeout(4000);

    await expect(productPage.productNotAvailableError).not.toBeVisible();
    await expect.poll(() => sshHits.length, { timeout: 10000 }).toBeGreaterThan(0);
    expect(
      sshHits.every((h) => h.status === 200),
      'Tas SSH images 200',
    ).toBeTruthy();
  });

  test('MDT Au: single image, no date controls, no Argo', async ({ productPage }) => {
    const mdtHits = productPage.trackRequests(/DR_SWOT\/MDTCMEMS\/Au\/Au\.gif/);
    const tagHits = productPage.trackRequests(/DR_SWOT\/TAGS\//);

    await productPage.goto('/product/swot-gsla/mdt?region=Au');
    await productPage.page.waitForTimeout(4000);

    // Date controls hidden for MDT
    await expect(productPage.dateNextButton).toHaveCount(0);
    await expect(productPage.datePicker).toHaveCount(0);
    await expect(productPage.resetDateButton).toHaveCount(0);

    await expect.poll(() => mdtHits.length, { timeout: 10000 }).toBeGreaterThan(0);
    expect(
      mdtHits.every((h) => h.status === 200),
      'MDT image 200',
    ).toBeTruthy();
    expect(tagHits.length, 'no Argo tags for MDT').toBe(0);
  });

  test('MDT Tas (local region): image loads from DR_SWOT/MDTCMEMS/Tas', async ({ productPage }) => {
    const mdtHits = productPage.trackRequests(/DR_SWOT\/MDTCMEMS\/Tas\/Tas\.gif/);

    await productPage.goto('/product/swot-gsla/mdt?region=Tas');
    await productPage.page.waitForTimeout(4000);

    await expect.poll(() => mdtHits.length, { timeout: 10000 }).toBeGreaterThan(0);
    expect(
      mdtHits.every((h) => h.status === 200),
      'MDT Tas image 200',
    ).toBeTruthy();
  });

  test('DAY → SSH transition: 8-digit date snaps to first file of day, no 404 page', async ({ productPage }) => {
    const sshHits = productPage.trackRequests(/DR_SWOT\/SSH\/Au\/\d{14}\.gif/);

    await productPage.goto('/product/swot-gsla/ssh?region=Au&date=20250220');
    await productPage.page.waitForTimeout(4000);

    await expect(productPage.productNotAvailableError).not.toBeVisible();

    const date = productPage.getSearchParamFromURL('date');
    expect(date, 'resolved to a real 14-digit file').toMatch(PRODUCT_FILE_REGEX);
    await expect.poll(() => sshHits.length, { timeout: 10000 }).toBeGreaterThan(0);
    expect(
      sshHits.every((h) => h.status === 200),
      'transition image 200',
    ).toBeTruthy();
  });
});

test.describe('SWOT SSH region switch (#558)', () => {
  // Real passes from edge, 20–29 Apr 2026. Au has several a day, Tas about one; every Tas pass is also in Au.
  const passesByRegion: Record<string, string[]> = {
    Au: [
      '20260420055634',
      '20260420204717',
      '20260421190455',
      '20260421204748',
      '20260425041615',
      '20260425055909',
      '20260425204953',
      '20260426041646',
      '20260426055940',
      '20260426074233',
      '20260426172436',
      '20260426205024',
      '20260426223317',
      '20260427041717',
      '20260427060011',
      '20260427190801',
      '20260428060042',
    ],
    Tas: [
      '20260420204717',
      '20260421190455',
      '20260421204748',
      '20260425055909',
      '20260426055940',
      '20260427060011',
      '20260427190801',
      '20260428060042',
    ],
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  type Pass = { region: string; date: string };

  // As the date picker shows it, e.g. 20260426055940 → 26 Apr 2026 05:59
  const toDisplayDate = (date: string) =>
    `${date.slice(6, 8)} ${MONTHS[Number(date.slice(4, 6)) - 1]} ${date.slice(0, 4)} ${date.slice(8, 10)}:${date.slice(10, 12)}`;

  const urlOf = ({ region, date }: Pass) => `/product/swot-gsla/ssh?region=${region}&date=${date}`;

  test.beforeEach(async ({ page }) => {
    await page.route('**/metadata/image-list/swotGsla-ssh?*', (route) => {
      const region = new URL(route.request().url()).searchParams.get('region') ?? '';
      const files = (passesByRegion[region] ?? []).map((date) => ({ name: `${date}.gif` }));
      return route.fulfill({ json: [{ productId: 'swotGsla-ssh', region, path: `/DR_SWOT/SSH/${region}`, files }] });
    });
    await page.route('**/resource/**.gif', (route) =>
      route.fulfill({
        contentType: 'image/gif',
        body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
      }),
    );
    await page.route('**/DR_SWOT/TAGS/**.txt', (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
    // Record every URL write, to check that nothing rewrites the date after Back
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
    const currentPass = () => ({
      region: productPage.getSearchParamFromURL('region') ?? '',
      date: productPage.getSearchParamFromURL('date') ?? '',
    });
    return {
      urlWrites: () => page.evaluate(() => (window as unknown as { urlWrites: string[] }).urlWrites.splice(0)),
      // A client-side push, as a minimap region click does, so the date lists stay cached
      switchTo: (region: string) =>
        page.evaluate(
          (url) => {
            window.history.pushState(null, '', url);
            window.dispatchEvent(new PopStateEvent('popstate'));
          },
          urlOf({ region, date: currentPass().date }),
        ),
      expectPass: async ({ region, date }: Pass) => {
        await expect.poll(() => `${currentPass().region} ${currentPass().date}`).toBe(`${region} ${date}`);
        await expect(productPage.selectedDate).toHaveText(toDisplayDate(date));
        await expect(page.locator(`img[src*="/DR_SWOT/SSH/${region}/${date}.gif"]`).first()).toBeAttached();
        await expect(productPage.productNotAvailableError).not.toBeVisible();
      },
    };
  };

  for (const [from, to] of [
    // The same day's pass, not the closer one the next morning
    [
      { region: 'Au', date: '20260426205024' },
      { region: 'Tas', date: '20260426055940' },
    ],
    // The same day's later pass, not the one the day before
    [
      { region: 'Au', date: '20260426041646' },
      { region: 'Tas', date: '20260426055940' },
    ],
  ]) {
    test(`TC-558-1: Au ${from.date} → Tas lands on ${to.date}`, async ({ page, productPage }) => {
      const { switchTo, expectPass } = helpersFor(page, productPage);
      await productPage.goto(urlOf(from));
      await expectPass(from);

      await switchTo(to.region);
      await expectPass(to);
    });
  }

  test('TC-558-2: switching Tas → Au keeps the pass, as every Tas pass is in Au', async ({ page, productPage }) => {
    const { switchTo, expectPass } = helpersFor(page, productPage);
    const tas = { region: 'Tas', date: '20260426055940' };
    await productPage.goto(urlOf(tas));
    await expectPass(tas);

    await switchTo('Au');
    await expectPass({ region: 'Au', date: tas.date });
    await switchTo('Tas');
    await expectPass(tas);
  });

  test('TC-558-3: Back returns to the Au pass without rewriting the URL', async ({ page, productPage }) => {
    const { switchTo, expectPass, urlWrites } = helpersFor(page, productPage);
    const au = { region: 'Au', date: '20260426205024' };
    const tas = { region: 'Tas', date: '20260426055940' };
    await productPage.goto(urlOf(au));
    await expectPass(au);
    await urlWrites(); // the router's own write on page load

    await switchTo('Tas');
    await expectPass(tas);
    // The resolved date replaces the pushed entry, so one Back returns to Au
    expect(await urlWrites()).toEqual([`pushState Tas ${au.date}`, `replaceState Tas ${tas.date}`]);

    await page.goBack();
    await expectPass(au);
    await page.waitForTimeout(1000); // give a stale date list the chance to rewrite the date
    await expectPass(au);
    expect(await urlWrites()).toEqual([]);
  });

  test('TC-558-5: an empty SWOT list keeps the requested pass', async ({ page, productPage }) => {
    // Keep the request inside the search window of any dates generated relative to today.
    await page.clock.setFixedTime(new Date(2026, 3, 27, 12));
    await page.route('**/metadata/image-list/swotGsla-ssh?*', (route) => route.fulfill({ json: [] }));
    await page.route('**/DR_SWOT/SSH/Tas/*.gif', (route) => route.fulfill({ status: 404 }));

    await productPage.goto(urlOf({ region: 'Tas', date: '20260426205024' }));
    await expect(productPage.selectedDate).toHaveText('26 Apr 2026 20:50');
    await expect(productPage.productNotAvailableError).toBeVisible();
    expect(productPage.getSearchParamFromURL('date')).toBe('20260426205024');
  });

  test('TC-558-6: a carried date outside the SWOT window stays unavailable', async ({ page, productPage }) => {
    await page.route('**/metadata/image-list/sixDaySst-sst?*', (route) =>
      route.fulfill({
        json: [{ productId: 'sixDaySst-sst', region: 'Au', path: '/SST/Au', files: [{ name: '20220101.gif' }] }],
      }),
    );
    await page.route('**/DR_SWOT/SSH/Au/20220101000000.gif', (route) => route.fulfill({ status: 404 }));

    await productPage.goto('/product/six-day-sst/sst?region=Au&date=20220101');
    await expect(productPage.selectedDate).toHaveText('01 Jan 2022');
    await productPage.switchProductViaDropdown('SWOT (experimental)');

    await expect(productPage.selectedDate).toHaveText('01 Jan 2022 00:00');
    await expect(productPage.productNotAvailableError).toBeVisible();
    expect(productPage.getSearchParamFromURL('date')).toBe('20220101000000');
  });

  test('TC-558-4: switching from 6-day SST carries its date to the first pass of that day, and Back returns', async ({
    page,
    productPage,
  }) => {
    const { expectPass, urlWrites } = helpersFor(page, productPage);
    await productPage.goto('/product/six-day-sst/sst?region=Au&date=20260426');
    await expect(productPage.selectedDate).toHaveText('26 Apr 2026');
    await urlWrites();

    await productPage.switchProductViaDropdown('SWOT (experimental)');
    // 26 Apr, not SWOT's landing pass on 27 Apr, and not cut to a day by 6-day SST's date list
    await expectPass({ region: 'Au', date: '20260426041646' });
    await page.waitForTimeout(1000);
    // The resolved pass replaces the pushed entry, so one Back returns to 6-day SST
    expect(await urlWrites()).toEqual(['pushState Au 20260426000000', 'replaceState Au 20260426041646']);

    await page.goBack();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/product/six-day-sst/sst');
    await expect(productPage.selectedDate).toHaveText('26 Apr 2026');
    await page.waitForTimeout(1000);
    expect(productPage.getSearchParamFromURL('date')).toBe('20260426');
    expect(await urlWrites()).toEqual([]);
  });
});

test.describe('SWOT lands on the latest pass (#10132)', () => {
  const LATEST = '20261208195650';
  const AU_PASSES = ['20260426041646', '20261206184955', '20261207193310', LATEST];
  const TIDAL_NATIONAL_MAP = '/product/tidal-currents/speed?region=Aust';
  // SWOT is the last Maps item, below the fold of the default 720px viewport
  test.use({ viewport: { width: 1280, height: 1000 } });

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 14, 10));
    await page.route('**/metadata/image-list/**', (route) => {
      const { pathname, searchParams } = new URL(route.request().url());
      const region = searchParams.get('region') ?? '';
      if (pathname.endsWith('/swotGsla-ssh')) {
        const files = region === 'Au' ? AU_PASSES.map((date) => ({ name: `${date}.gif` })) : [];
        return route.fulfill({ json: [{ productId: 'swotGsla-ssh', region, path: `/DR_SWOT/SSH/${region}`, files }] });
      }
      if (pathname.includes('tidalCurrents')) return route.fulfill({ json: [] });
      // Other products run days past SWOT's latest pass, so writing their latest date would show up
      const files = ['20260426', '20261211'].map((date) => ({ name: `${date}.gif` }));
      return route.fulfill({ json: [{ path: '/', files }] });
    });
    // SWOT maps that are not in the list are missing on the server too
    await page.route(/\.(gif|png)$/, (route) => {
      const url = route.request().url();
      if (url.includes('/DR_SWOT/SSH/') && !AU_PASSES.some((date) => url.endsWith(`/Au/${date}.gif`))) {
        return route.fulfill({ status: 404 });
      }
      return route.fulfill({
        contentType: 'image/gif',
        body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
      });
    });
    await page.route('**/resource/**/*.txt', (route) => route.fulfill({ contentType: 'text/plain', body: '' }));
  });

  /** Records every SWOT URL date and any not-available error, including ones that only flash up. */
  const watchTransitions = (page: Page) =>
    page.evaluate(() => {
      const seen = { dates: [] as (string | null)[], hasError: false };
      Object.assign(window, { seen });
      new MutationObserver(() => {
        if (location.pathname.includes('swot-gsla')) {
          const date = new URLSearchParams(location.search).get('date');
          if (seen.dates.at(-1) !== date || !seen.dates.length) seen.dates.push(date);
        }
        if (document.body.innerText.includes('is not available for this product')) seen.hasError = true;
      }).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    });
  const getTransitions = (page: Page) =>
    page.evaluate(() => (window as unknown as { seen: { dates: (string | null)[]; hasError: boolean } }).seen);

  const viaNavbar = (productPage: ProductPage) => productPage.navbar.clickMenuItem('maps', 'SWOT (experimental)');
  const viaDropdown = (productPage: ProductPage) => productPage.switchProductViaDropdown('SWOT (experimental)');

  const cases = [
    {
      name: 'TC-10132-1: the navbar, from the national Tidal map',
      start: TIDAL_NATIONAL_MAP,
      ready: (productPage: ProductPage) => expect(productPage.selectedDate).toHaveText('2026'),
      enter: viaNavbar,
    },
    {
      name: 'TC-10132-2: the product switcher, from the national Tidal map',
      start: TIDAL_NATIONAL_MAP,
      ready: (productPage: ProductPage) => expect(productPage.selectedDate).toHaveText('2026'),
      enter: viaDropdown,
    },
    {
      // The navbar never carries a date
      name: 'TC-10132-3: the navbar, from 6-day SST on 26 Apr',
      start: '/product/six-day-sst/sst?region=Au&date=20260426',
      ready: (productPage: ProductPage) => expect(productPage.selectedDate).toHaveText('26 Apr 2026'),
      enter: viaNavbar,
    },
    {
      // "All time" is a filter, not a date
      name: 'TC-10132-4: the product switcher, from Current Meters "All time"',
      start: '/product/current-meters/moored-instrument-array?region=01_Aust&date=0000',
      ready: (productPage: ProductPage) => expect(productPage.regionLabel).toBeVisible(),
      enter: viaDropdown,
    },
  ];

  for (const { name, start, ready, enter } of cases) {
    test(`${name} → the latest pass, and Back returns`, async ({ page, productPage }) => {
      await productPage.goto(start);
      await ready(productPage);
      await page.waitForTimeout(500); // let the page settle its own URL first
      const startUrl = page.url();
      await watchTransitions(page);

      await enter(productPage);

      await expect.poll(() => new URL(page.url()).pathname).toBe('/product/swot-gsla/ssh');
      await expect.poll(() => productPage.getSearchParamFromURL('date')).toBe(LATEST);
      expect(productPage.getSearchParamFromURL('region')).toBe('Au');
      await expect(productPage.selectedDate).toHaveText('08 Dec 2026 19:56');
      await expect(page.locator(`img[src*="/DR_SWOT/SSH/Au/${LATEST}.gif"]`).first()).toBeAttached();
      await expect(productPage.productNotAvailableError).not.toBeVisible();
      expect(await getTransitions(page)).toEqual({ dates: [null, LATEST], hasError: false });

      // The latest pass replaces the pushed entry, so one Back returns to the previous page
      await page.goBack();
      await expect.poll(() => page.url()).toBe(startUrl);
      await page.waitForTimeout(1000); // give a stale date list the chance to rewrite the date
      expect(page.url()).toBe(startUrl);
    });
  }
});
