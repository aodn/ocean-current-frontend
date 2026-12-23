import '@/configs/dayjs';
import { PropsWithChildren } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '@/configs/query';
import { RegionScope } from '@/constants/region';
import useProductStore, { setProductId, setRegionCode } from '@/stores/product-store/productStore';
import { ProductID } from '@/types/product';
import { useProductContentData } from './useProductContentData';

vi.mock('@/services/imageList');

const getRegionData = (productId: ProductID, regionCode: string) => {
  setProductId(productId);
  setRegionCode(regionCode);
  const client = createTestQueryClient();
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return renderHook(() => useProductContentData(), { wrapper }).result.current.regionData;
};

describe('useProductContentData — region data', () => {
  const initialState = useProductStore.getState();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    useProductStore.setState(initialState, true);
  });

  it.each([
    ['POLAR', RegionScope.State],
    ['GAB', RegionScope.Local],
    ['NSW', RegionScope.Local],
  ])('finds the SealCTD region %s', (regionCode, scope) => {
    expect(getRegionData('sealCtd-sealTracks', regionCode)).toMatchObject({ path: regionCode, scope });
  });

  it('uses the shared region list for other products', () => {
    expect(getRegionData('sixDaySst-sst', 'Adelaide')).toMatchObject({ path: 'Adelaide', scope: RegionScope.Local });
    expect(getRegionData('sixDaySst-sst', 'POLAR').path).toBeUndefined();
  });
});
