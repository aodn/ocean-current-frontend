import { render } from '@testing-library/react';
import { useMap, type MapMouseEvent } from 'react-map-gl/mapbox';
import { useQueryParams } from '@/hooks';
import { resetCurrentMetersStore, setDeploymentPlot } from '@/stores/current-meters-store/currentMeters';
import { getPropertyFromMapFeatures } from '../utils';
import CurrentMetersDeploymentPlotsLayer from './CurrentMetersDeploymentPlotsLayer';

vi.mock('react-map-gl/mapbox', () => ({ useMap: vi.fn(), Source: () => null, Layer: () => null }));
vi.mock('react-router', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/hooks', () => ({ useQueryParams: vi.fn() }));
vi.mock('../utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils')>()),
  getPropertyFromMapFeatures: vi.fn(),
}));
vi.mock('../utils/layerPriority', () => ({
  shouldDeferToHigherPriorityLayer: () => false,
  hasFeatureAtPoint: () => true,
}));

const clickSelectedMiniMapPlot = (view: string | undefined) => {
  const updateQueryParams = vi.fn();
  vi.mocked(useQueryParams).mockReturnValue({
    searchParams: { view },
    updateQueryParams,
  } as unknown as ReturnType<typeof useQueryParams>);
  const map = { on: vi.fn(), off: vi.fn(), getCanvas: () => ({ style: {} }), flyTo: vi.fn() };
  vi.mocked(useMap).mockReturnValue({ current: map } as unknown as ReturnType<typeof useMap>);
  vi.mocked(getPropertyFromMapFeatures).mockReturnValue({ title: 'CH100', region: '11_Coffs' });

  render(<CurrentMetersDeploymentPlotsLayer isMiniMap subProduct={null} />);
  const click = map.on.mock.calls.find(([event]) => event === 'click')![2] as (event: MapMouseEvent) => Promise<void>;
  return { click: () => click({} as MapMouseEvent), updateQueryParams };
};

describe('CurrentMetersDeploymentPlotsLayer — selected plot on the mini map', () => {
  beforeEach(() => {
    resetCurrentMetersStore();
    setDeploymentPlot('CH100');
  });

  it('leaves the calendar view', async () => {
    const { click, updateQueryParams } = clickSelectedMiniMapPlot('calendar');
    await click();
    expect(updateQueryParams).toHaveBeenCalledWith({ view: null });
  });

  it('does not touch the URL outside the calendar view', async () => {
    const { click, updateQueryParams } = clickSelectedMiniMapPlot(undefined);
    await click();
    expect(updateQueryParams).not.toHaveBeenCalled();
  });
});
