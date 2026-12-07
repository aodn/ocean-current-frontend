import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { mapboxLayerIds } from '@/constants/mapboxId';
import { useSetProductId } from '@/hooks';
import useProductStore, { setProductId } from '@/stores/product-store/productStore';
import RegionPolygonLayer from './RegionPolygonLayer';

vi.mock('react-map-gl/mapbox', () => ({
  Source: ({ children }: { children: React.ReactNode }) => children,
  Layer: ({ id, type, filter }: { id?: string; type: string; filter?: unknown[] }) => (
    <div data-testid={id ?? type} data-filter={JSON.stringify(filter)} />
  ),
  useMap: () => ({}),
}));

vi.mock('@/services/hooks', () => ({
  useRegionLatestDates: () => ({ isLoading: false }),
}));

function SurfaceWavesMiniMap() {
  useSetProductId('product', setProductId);
  return <RegionPolygonLayer isMiniMap />;
}

afterEach(() => {
  act(() => useProductStore.setState(useProductStore.getInitialState()));
});

it('keeps Australia/NZ selected in the minimap when switching from the wave map to a buoy and back', async () => {
  const waveUrl = '/product/surface-waves/wave?region=Au&date=2026041300';
  const buoyUrl = '/product/surface-waves/buoy-timeseries?region=Maria_Island&date=2026041300';
  const router = createMemoryRouter([{ path: '/product/:product/:subProduct', element: <SurfaceWavesMiniMap /> }], {
    initialEntries: [waveUrl],
  });
  render(<RouterProvider router={router} />);

  const expectAustraliaSelected = () => {
    const filter = JSON.stringify(['==', 'name', 'Australia/NZ']);
    expect(screen.getByTestId(mapboxLayerIds.PRODUCT_REGION_SELECTED_BOX_LAYER_ID)).toHaveAttribute(
      'data-filter',
      filter,
    );
    expect(screen.getByTestId('symbol')).toHaveAttribute('data-filter', filter);
  };

  expectAustraliaSelected();
  await act(() => router.navigate(buoyUrl));
  expectAustraliaSelected();
  await act(() => router.navigate(waveUrl));
  expectAustraliaSelected();
});
