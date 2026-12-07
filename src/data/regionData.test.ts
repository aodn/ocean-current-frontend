import { RegionScope } from '@/constants/region';
import { getRegionByRegionCode, isProductAvailableInRegion } from '@/utils/region-utils/region';
import { ProductID } from '@/types/product';
import { validateCoords } from '@/utils/validators/map';
import { allRegions } from './regionData';

describe('Coral Sea state regions', () => {
  it.each([
    ['CoralWest', 'Coral Sea West', [147, -30, 171, -16]],
    ['CoralEast', 'Coral Sea East', [165, -27, 181, -14]],
  ])('resolves %s as a state region with legacy bounds', (code, title, coords) => {
    expect(getRegionByRegionCode(code)).toEqual({ code, title, coords, scope: RegionScope.State });
  });

  it.each<ProductID>([
    'sixDaySst-sst',
    'sixDaySst-sstAnomaly',
    'sixDaySst-centiles',
    'oceanColour-chlA',
    'oceanColour-chlAAge',
    'adjustedSeaLevelAnomaly-sla',
  ])('is available for %s', (productId) => {
    expect(isProductAvailableInRegion(productId, 'CoralWest')).toBe(true);
    expect(isProductAvailableInRegion(productId, 'CoralEast')).toBe(true);
  });

  it.each<ProductID>(['fourHourSst-sst', 'adjustedSeaLevelAnomaly-centiles', 'monthlyMeans-30day'])(
    'is not available for %s',
    (productId) => {
      expect(isProductAvailableInRegion(productId, 'CoralWest')).toBe(false);
      expect(isProductAvailableInRegion(productId, 'CoralEast')).toBe(false);
    },
  );

  it('does not create monthly means regions for the Coral Sea', () => {
    expect(allRegions.some(({ code }) => code.startsWith('Coral') && code.endsWith('_mm'))).toBe(false);
  });
});

describe('allRegions', () => {
  it('only contains bounds that pass coordinate validation', () => {
    allRegions.forEach(({ coords }) => expect(validateCoords(coords)).toBe(true));
  });
});
