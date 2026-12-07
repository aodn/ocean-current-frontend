import { expect, test } from '../../fixtures/base-test';

const latest = '20261130';
const afterLatest = '20261203';

test.beforeEach(async ({ page, mockApi }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 4, 10, 0));
  await mockApi.useArgoMocks(latest);
});

test("corrects a date after Argo's latest date in the URL, the picker and the profiles", async ({ page, mapPage }) => {
  const profilesForLatest = page.waitForRequest((request) => request.url().endsWith(`/profiles/map/${latest}`));

  await mapPage.goto(`/map/argo?date=${afterLatest}`);

  await expect(mapPage.selectedDate).toHaveText('30 Nov 2026');
  await expect.poll(() => mapPage.getSearchParamFromURL('date')).toBe(latest);
  await profilesForLatest;
});

test('keeps a date that Argo has', async ({ page, mapPage }) => {
  const profiles = page.waitForRequest((request) => request.url().endsWith('/profiles/map/20261120'));

  await mapPage.goto('/map/argo?date=20261120');

  await expect(mapPage.selectedDate).toHaveText('20 Nov 2026');
  await profiles;
  expect(mapPage.getSearchParamFromURL('date')).toBe('20261120');
});

test('leaves a URL with no date without one', async ({ mapPage }) => {
  await mapPage.goto('/map/argo');

  await expect(mapPage.selectedDate).toHaveText('30 Nov 2026');
  expect(mapPage.getSearchParamFromURL('date')).toBeNull();
});
