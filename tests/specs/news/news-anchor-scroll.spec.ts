import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/base-test';

/**
 * Hash links on the News page must land the article title just below the
 * sticky header, not behind it (aodn/backlog#8635), however the user gets there.
 */

const ARTICLE = 'Coastal_currents_estimated_from_tide_gauges';
const OTHER_ARTICLE = 'FishSOOP_taking_the_temperature_of_the_coastal_ocean_from_fishing_vessels';
// The legacy site's date anchor for the FishSOOP article.
const DATE_ARTICLE = '20251217';

// Desktop and mobile show different headers, of different heights.
const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 720 },
  { name: 'mobile', width: 390, height: 844 },
];

// Distance in pixels between the bottom of the sticky header and the top of the article
// holding the title. Measuring the article, not the <h3>, checks that the whole title card
// is in view: landing the <h3> itself at the header leaves the card's top under the navbar.
const articleDistanceFromHeader = (page: Page, id: string) =>
  page.evaluate((targetId) => {
    const header = document.getElementById('app-header')!.getBoundingClientRect();
    const article = document.getElementById(targetId)!.closest('article')!.getBoundingClientRect();
    return Math.abs(article.top - header.bottom);
  }, id);

// Allows 1px for subpixel rounding of the header height.
const expectTitleJustBelowHeader = async (page: Page, id: string) => {
  await expect
    .poll(() => articleDistanceFromHeader(page, id), { message: `#${id} sits just below the header` })
    .toBeLessThanOrEqual(1);
};

// Moves the title lower down the viewport, so the test can see it being scrolled back up.
const scrollTitleDown = (page: Page, id: string) =>
  page.evaluate((targetId) => {
    document.getElementById(targetId)!.scrollIntoView({ block: 'center' });
  }, id);

for (const { name, width, height } of VIEWPORTS) {
  test.describe(`News anchor scroll (${name})`, () => {
    test.use({ viewport: { width, height } });

    test.beforeEach(async ({ mockApi, newsPage }) => {
      await mockApi.useNewsImageMocks();
      await newsPage.goto(`/news#${ARTICLE}`);
      // The News page is lazy-loaded, so it renders after the load event.
      await expect(newsPage.page.locator(`#${ARTICLE}`)).toBeAttached();
      // Let the images load, so the layout stops shifting before each case starts.
      await newsPage.page.waitForLoadState('networkidle');
    });

    test('opening a link shows the title below the header', async ({ newsPage }) => {
      await expectTitleJustBelowHeader(newsPage.page, ARTICLE);
    });

    test('re-entering the same URL shows the title below the header', async ({ newsPage }) => {
      await expectTitleJustBelowHeader(newsPage.page, ARTICLE);
      await scrollTitleDown(newsPage.page, ARTICLE);

      // Same as pressing Enter on the unchanged URL in the address bar: the browser
      // scrolls to the fragment itself, without reloading the page.
      await newsPage.page.evaluate(() => {
        window.location.assign(window.location.href);
      });

      await expectTitleJustBelowHeader(newsPage.page, ARTICLE);
    });

    test('clicking the title of the current article shows it below the header', async ({ newsPage }) => {
      await expectTitleJustBelowHeader(newsPage.page, ARTICLE);
      await scrollTitleDown(newsPage.page, ARTICLE);

      await newsPage.page.locator(`a[href="#${ARTICLE}"]`).click();

      await expectTitleJustBelowHeader(newsPage.page, ARTICLE);
    });

    test('clicking the title of another article shows it below the header', async ({ newsPage }) => {
      await expectTitleJustBelowHeader(newsPage.page, ARTICLE);
      await scrollTitleDown(newsPage.page, OTHER_ARTICLE);

      await newsPage.page.locator(`a[href="#${OTHER_ARTICLE}"]`).click();

      await expect(newsPage.page).toHaveURL(new RegExp(`#${OTHER_ARTICLE}$`));
      await expectTitleJustBelowHeader(newsPage.page, OTHER_ARTICLE);
    });

    // Older articles keep the legacy site's date anchor too, so saved links still work (aodn/backlog#490).
    test('opening a date link shows the article below the header', async ({ newsPage }) => {
      await newsPage.page.goto('about:blank');
      await newsPage.goto(`/news#${DATE_ARTICLE}`);
      await expect(newsPage.page.locator(`[id="${DATE_ARTICLE}"]`)).toBeAttached();

      await expectTitleJustBelowHeader(newsPage.page, DATE_ARTICLE);
      await expect(newsPage.page.locator(`[id="${DATE_ARTICLE}"] h3`)).toHaveId(OTHER_ARTICLE);
    });
  });
}
