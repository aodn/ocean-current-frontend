import type { Page } from '@playwright/test';
import { MOCK_IMAGE_SVG } from '../data/mock-images';

const calendarList = (version: string, names: string[]) => [
  {
    path: `/timeseries/ANMN_P${version}`,
    productId: `currentMetersCalendar-${version}`,
    region: null,
    depth: null,
    files: names.map((name) => ({ name })),
  },
];

export const MOCK_CURRENT_METERS_CALENDARS: Record<string, ReturnType<typeof calendarList>> = {
  'currentMetersCalendar-54': calendarList('54', [
    'NW_2022-25.gif',
    'NW_2025-28.gif',
    'SW+S_2025-28.gif',
    'East_2025-28.gif',
    'NRS_2025-28.gif',
  ]),
  'currentMetersCalendar-48': calendarList('48', [
    'EACADCP_2018-21.gif',
    'EACADCP_2021-24.gif',
    'ITFADCP_2021-24.gif',
    'EACADV_2021-24.gif',
    'ITFADV_2021-24.gif',
    'SO_2018-21.gif',
  ]),
};

// The calendar pages only matter for their `<map>` tags, drawn on the 800×600 mock GIF.
// Same markup as the legacy server, including its reversed y coords.
const calendarPage = (maps: Record<string, string[]>) =>
  Object.entries(maps)
    .map(
      ([name, hrefs]) =>
        `<map name="${name}">${hrefs
          .map((href, i) => `<area shape="rect" coords="100 ${120 + i * 40} 400 ${100 + i * 40}" href="${href}">`)
          .join('')}</map> <img src="${name}.gif" usemap="#${name}">`,
    )
    .join('\n');

const MOCK_CALENDAR_PAGES: Record<string, string> = {
  'ANMN_P54/ANMNcalendar.html': calendarPage({
    'NW_2025-28': ['TAN100/xyz/TAN100-2507-ADCP-103_xyz.html', 'TAN100/zt/TAN100-2507-ADCP-103_zt.html'],
  }),
};

const tan100Plots = {
  productId: 'currentMetersPlot-54',
  region: 'TAN100',
  depthData: ['xyz', 'zt'].map((type) => ({
    depth: type,
    path: `/timeseries/ANMN_P54/TAN100/${type}`,
    files: [`TAN100-2507-ADCP-103_${type}.gif`, `TAN100-2602-ADCP-104_${type}.gif`, 'latest.gif'],
  })),
};

export async function registerCurrentMetersCalendarMocks(page: Page): Promise<void> {
  await page.route('**/timeseries/ANMN_P*/*calendar.html', (route) => {
    const pagePath = new URL(route.request().url()).pathname.split('/timeseries/').pop() ?? '';
    const body = MOCK_CALENDAR_PAGES[pagePath];
    return body ? route.fulfill({ status: 200, contentType: 'text/html', body }) : route.fulfill({ status: 404 });
  });
  await page.route('**/api/v1/metadata/image-list/current-meters/TAN100', (route) => {
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(tan100Plots) });
  });
  await page.route('**/timeseries/ANMN_P54/TAN100/*/*.gif', (route) => {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: MOCK_IMAGE_SVG });
  });
  await page.route('**/api/v1/metadata/image-list/currentMetersCalendar-*', (route) => {
    const productId = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_CURRENT_METERS_CALENDARS[productId] ?? []),
    });
  });
  await page.route('**/timeseries/ANMN_P*/*.gif', (route) => {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: MOCK_IMAGE_SVG });
  });
}
