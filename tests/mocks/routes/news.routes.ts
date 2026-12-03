import type { Page } from '@playwright/test';
import { MOCK_IMAGE_SVG } from '../data/mock-images';

// The News page shows hundreds of real images, many of them several MB, from the legacy
// server. The mock keeps the page quick to load, and still shifts the layout as each
// image arrives.
export async function registerNewsImageMocks(page: Page): Promise<void> {
  await page.route('**/*', (route) => {
    if (route.request().resourceType() !== 'image') {
      return route.fallback();
    }
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: MOCK_IMAGE_SVG });
  });
}
