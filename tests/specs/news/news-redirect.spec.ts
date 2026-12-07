import { test, expect } from '../../fixtures/base-test';

test.describe('News PHP redirect', () => {
  test('redirects /news.php to /news', async ({ newsPage }) => {
    await newsPage.goto('/news.php');
    await newsPage.page.waitForURL(/\/news($|\?|#)/);

    expect(newsPage.url()).toContain('/news');
    expect(newsPage.url()).not.toContain('/news.php');
  });

  test('redirects /news.php with hash to /news preserving the hash', async ({ newsPage }) => {
    await newsPage.goto('/news.php#a-news-title');
    await newsPage.page.waitForURL(/\/news#a-news-title$/);

    expect(newsPage.url()).toContain('/news#a-news-title');
    expect(newsPage.url()).not.toContain('/news.php');
  });
});

test('opens the December El Nino article from the home page and shows the figure links', async ({
  homePage,
  newsPage,
}) => {
  const title = 'A strong El Nino is coming. This does not mean Australian waters are going to be warm everywhere.';
  const hash = '#A_strong_El_Nino_is_coming_This_does_not_mean_Australian_waters_are_going_to_be_warm_everywhere';

  await homePage.load();
  await homePage.page.getByRole('link', { name: title, exact: true }).click();

  await expect(newsPage.page).toHaveURL(`/news${hash}`);
  const article = newsPage.page
    .getByRole('article')
    .filter({ has: newsPage.page.getByRole('heading', { name: title }) });
  const date = article.getByText('2 December, 2026', { exact: true });
  await expect(article).toBeVisible();
  await expect(article.getByText('David Griffin and Gabriela S. Pilo')).toBeVisible();
  await expect(date).toBeVisible();
  const figureOne = 'A map showing lower-than-normal sea level in the western equatorial Pacific';
  await expect(article.getByRole('img', { name: figureOne })).toHaveAttribute(
    'src',
    '/resource/news/20261202/20261015.gif',
  );
  await expect(article.getByRole('link', { name: figureOne })).toHaveAttribute(
    'href',
    '/product/monthly-means/30-day?region=SLA30d&date=202610',
  );
  await expect(article.getByRole('link', { name: 'FishSOOP', exact: true })).toHaveAttribute(
    'href',
    '/product/fish-soop/regional-profiles',
  );
  await expect(article.getByRole('link', { name: /Figure 2/ })).toHaveAttribute(
    'href',
    '/product/fish-soop/regional-profiles?region=Darwin&date=20261106',
  );
  await expect(article.getByRole('link', { name: /Figure 3/ })).toHaveAttribute(
    'href',
    '/resource/GSLA_ts/SLA_WEqPac.png',
  );
  await expect(article.getByRole('link', { name: /Figure 4/ })).toHaveAttribute(
    'href',
    '/product/monthly-means/30-day?region=SLA30d&date=201101',
  );
  await expect(article.getByRole('link', { name: /Figure 5/ })).toHaveAttribute(
    'href',
    'https://oceancurrent.aodn.org.au/gliders/4day.php?link=TwoRocks20110310_30d/latest.html',
  );

  for (const width of [1166, 390]) {
    await newsPage.page.setViewportSize({ width, height: 800 });
    const lineCount = await date.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    });
    expect(lineCount, `date should fit on one line at ${width}px`).toBe(1);
  }
});
