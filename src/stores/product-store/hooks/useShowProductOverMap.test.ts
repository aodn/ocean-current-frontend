import { renderHook } from '@testing-library/react';
import { useQueryParams } from '@/hooks';
import useProductCheck from './useProductCheck';
import { useShowProductOverMap } from './useShowProductOverMap';

vi.mock('./useProductCheck');
vi.mock('@/hooks', () => ({
  useArgoProductValidQueryParams: () => ({ isArgoValid: false }),
  useQueryParams: vi.fn(),
}));
vi.mock('../productStore', () => ({
  default: (selector: (state: { productParams: { productId: string } }) => unknown) =>
    selector({ productParams: { productId: 'currentMeters-shelf' } }),
}));

const mockParams = (params: Record<string, string>) =>
  vi.mocked(useQueryParams).mockReturnValue({
    getQueryParamsByKey: (key: string) => params[key] ?? null,
  } as unknown as ReturnType<typeof useQueryParams>);

describe('useShowProductOverMap — Current Meters', () => {
  beforeEach(() => {
    vi.mocked(useProductCheck).mockReturnValue({ isCurrentMeters: true } as ReturnType<typeof useProductCheck>);
  });

  it('shows the product content for the calendar view on map-only sub-products', () => {
    mockParams({ region: '01_Aust', view: 'calendar' });
    expect(renderHook(() => useShowProductOverMap()).result.current).toBe(true);
  });

  it('keeps the map for Shelf outside the calendar view', () => {
    mockParams({ region: '01_Aust' });
    expect(renderHook(() => useShowProductOverMap()).result.current).toBe(false);
  });
});
