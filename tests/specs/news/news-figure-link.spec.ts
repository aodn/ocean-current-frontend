import { test, expect } from '../../fixtures/base-test';

test('the Figure 1 link only covers the sea level anomaly image', async ({ mockApi, newsPage }) => {
  await mockApi.useNewsImageMocks();
  await newsPage.goto('/news');

  const name = 'A map showing lower-than-normal sea level in the western equatorial Pacific';
  const image = newsPage.page.getByRole('img', { name });
  const link = newsPage.page.getByRole('link', { name });
  await expect(link).toHaveAttribute('href', '/product/monthly-means/30-day?region=SLA30d&date=202610');
  await expect(link).toBeVisible();

  const imageBounds = await image.boundingBox();
  const linkBounds = await link.boundingBox();
  expect(linkBounds).toEqual(imageBounds);
});
