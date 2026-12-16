import { OC_PRODUCTS } from '@/constants/product';
import { linksData } from './linksData';
import { sidebarProductsNav } from './sidebarProductsNav';

it('links to the Gliders map from the navbar', () => {
  const gliders = linksData.flatMap(({ links }) => links ?? []).find(({ id }) => id === 'gliders');
  expect(gliders?.url).toBe('/map/gliders');
});

it('includes Gliders in the product sidebar and product list', () => {
  expect(sidebarProductsNav).toContainEqual(expect.objectContaining({ id: 'gliders' }));
  expect(OC_PRODUCTS).toContainEqual(expect.objectContaining({ key: 'gliders' }));
});
