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

export async function registerCurrentMetersCalendarMocks(page: Page): Promise<void> {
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
