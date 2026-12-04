import type { Page } from '@playwright/test';

/** One float whose profile `href` carries the date, as the legacy server's image map does. */
const argoProfilesMap = (date: string) =>
  `<map><area data-maptype="Argo" coords="100 100 104 104" href="../profiles/${date}_5905578_65.gif"></map>`;

/**
 * Argo's latest date and its daily profile maps. The latest-dates response has a single
 * entry with no region, as the API returns for Argo.
 */
export async function registerArgoMocks(page: Page, latestDate: string): Promise<void> {
  await page.route('**/api/v1/metadata/latest-dates/argo', (route) =>
    route.fulfill({ json: { productId: 'argo', regionLatestDates: [{ region: '', latestDate }] } }),
  );
  await page.route(/\/resource\/profiles\/map\/\d{8}$/, (route) => {
    const date = new URL(route.request().url()).pathname.split('/').pop()!;
    // The server has no map for a date after the latest one
    if (date > latestDate) return route.fulfill({ status: 404 });
    return route.fulfill({ contentType: 'text/html', body: argoProfilesMap(date) });
  });
}
