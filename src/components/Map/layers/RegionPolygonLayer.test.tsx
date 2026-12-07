import '@/configs/dayjs';
import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useMap } from 'react-map-gl/mapbox';
import { useRegionLatestDates } from '@/services/hooks';
import useProductStore, { setProductId } from '@/stores/product-store/productStore';
import { ProductID } from '@/types/product';
import RegionPolygonLayer from './RegionPolygonLayer';

vi.mock('react-map-gl/mapbox', () => ({ Source: () => null, Layer: () => null, useMap: vi.fn() }));
vi.mock('@/services/hooks', () => ({ useRegionLatestDates: vi.fn() }));
vi.mock('../utils', () => ({
  getPropertyFromMapFeatures: () => ({ name: 'Bass Strait', code: 'Bass' }),
  waitForMapAnimationAsync: () => Promise.resolve(),
}));
vi.mock('../utils/layerPriority', () => ({
  shouldDeferToHigherPriorityLayer: () => false,
  hasFeatureAtPoint: () => true,
  shouldBlockRegionHover: () => false,
}));

/** Clicks the Bass polygon and returns the resulting query string. */
const selectBass = async (productId: ProductID, search: string) => {
  setProductId(productId);
  vi.mocked(useRegionLatestDates).mockReturnValue({
    data: { productId, regionLatestDates: [{ region: 'Bass', latestDate: '202704020100', path: '' }] },
    isLoading: false,
  } as unknown as ReturnType<typeof useRegionLatestDates>);

  const handlers: Record<string, (event: object) => void> = {};
  const feature = {
    id: 1,
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [143, -42],
          [151, -42],
          [151, -37],
          [143, -37],
          [143, -42],
        ],
      ],
    },
  };
  vi.mocked(useMap).mockReturnValue({
    current: {
      on: (type: string, _layer: string, handler: (event: object) => void) => {
        handlers[type] = handler;
      },
      off: vi.fn(),
      fitBounds: vi.fn(),
      queryRenderedFeatures: () => [feature],
    },
  } as unknown as ReturnType<typeof useMap>);

  const router = createMemoryRouter([{ path: '*', element: <RegionPolygonLayer isMiniMap /> }], {
    initialEntries: [`/product${search}`],
  });
  render(<RouterProvider router={router} />);
  act(() => handlers.mousemove({ point: {} }));
  await act(async () => handlers.click({ point: {} }));
  return router.state.location.search;
};

describe('RegionPolygonLayer — date when selecting a Tidal Currents region', () => {
  const initialState = useProductStore.getState();

  afterEach(() => {
    useProductStore.setState(initialState);
  });

  it.each([
    ['no date was requested', '?region=Aust'],
    ['the date is not a map timestamp', '?region=Aust&date=20260603'],
  ])('leaves the date to the indexed list when %s', async (_, search) => {
    expect(await selectBass('tidalCurrents-spd', search)).toBe('?region=Bass');
  });

  it('keeps a requested map timestamp', async () => {
    expect(await selectBass('tidalCurrents-spd', '?region=Darwin&date=202612251200')).toBe(
      '?region=Bass&date=202612251200',
    );
  });

  it('keeps the month carried from a station', async () => {
    expect(await selectBass('tidalCurrents-spd', '?region=Darwin&date=202612&point=Darwin')).toBe(
      '?region=Bass&date=202612',
    );
  });

  it('still uses the latest date for other products', async () => {
    expect(await selectBass('adjustedSeaLevelAnomaly-sla', '')).toBe('?region=Bass&date=202704020100');
  });
});
