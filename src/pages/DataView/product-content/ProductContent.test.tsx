import '@/configs/dayjs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { createTestQueryClient } from '@/configs/query';
import { fetchArgoProfileCyclesByWmoId } from '@/services/argo';
import { fetchCurrentMetersCalendarList } from '@/services/imageList';
import { useProductContentData } from './hooks/useProductContentData';
import ProductContent from './ProductContent';

vi.mock('../data-image/DataImageWithArgoMap', () => ({
  default: ({ src }: { src: string }) => <img src={src} alt="SST map" />,
}));
vi.mock('../data-image/DataImageWithArgoAndSealCTDMap', () => ({
  default: ({ src }: { src: string }) => <img src={src} alt="Seal tracks map" />,
}));
vi.mock('@/services/argo');
vi.mock('@/services/imageList');
vi.mock('./hooks/useProductContentData');

const outletContext = vi.hoisted(() => ({ showVideo: false }));

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useOutletContext: () => ({ ...outletContext }),
}));

// Needed by ErrorImage's <Link> and ProductContent's checkProductHasSubProduct call
vi.mock('@/utils/product-utils/product', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/product-utils/product')>()),
  getProductPathWithSubProduct: vi.fn(() => 'argo'),
  checkProductHasSubProduct: vi.fn(() => false),
}));

const WMO_ID = '1234567';

const mockArgoData = {
  productChecks: {
    isArgo: true,
    isCurrentMeters: false,
    isCurrentMetersMooredInstrumentArray: false,
    isTidalCurrents: false,
    isSealCtd: false,
    isSealCtdTags: false,
    isSurfaceWaves: false,
    isSurfaceWavesBuoyTimeseries: false,
    isOceanColour: false,
    isOceanColourChlA: false,
    isEACMooringArray: false,
    isClimatology: false,
    isMonthlyMeans: false,
    isRegionRequired: false,
  },
  argoParams: {
    worldMeteorologicalOrgId: WMO_ID,
    cycle: '001',
    depth: '2000M',
  },
  useDate: dayjs('2025-01-01'),
  useProductId: 'argo',
  mainProduct: { key: 'argo' },
  subProduct: null,
  useRegionCode: 'Au',
  useArgoProfileCycles: [],
  currentMetersParams: { region: '', date: '', property: '', depth: '', deploymentPlot: '' },
  urlParams: {},
  hasSelectedParams: { point: false, sealCtdTag: false, buoyRegion: false },
  regionData: { path: 'Au', scope: 'Au', targetPath: 'Au' },
  argoTagFilePath: null,
  oceanColourImageData: undefined,
  tidalCurrentsImageData: undefined,
  dateString: '2025010100',
};

const renderComponent = () =>
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>
        <ProductContent />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('ProductContent — Argo image rendering', () => {
  beforeEach(() => {
    const mock = mockArgoData as unknown as ReturnType<typeof useProductContentData>;
    vi.mocked(useProductContentData).mockReturnValue(mock);
  });

  it('renders product image immediately without waiting for profile cycles', async () => {
    vi.mocked(fetchArgoProfileCyclesByWmoId).mockReturnValue(new Promise(() => {}));

    renderComponent();

    await waitFor(() => {
      expect(screen.getByAltText('product')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('loading-component')).not.toBeInTheDocument();
  });

  it('renders product image even when profile cycles query fails', async () => {
    vi.mocked(fetchArgoProfileCyclesByWmoId).mockRejectedValue(new Error('Network error'));

    renderComponent();

    await waitFor(() => {
      expect(screen.getByAltText('product')).toBeInTheDocument();
    });
    expect(screen.queryByAltText('not found icon')).not.toBeInTheDocument();
  });

  it('shows ErrorImage when the product image 404s', async () => {
    vi.mocked(fetchArgoProfileCyclesByWmoId).mockResolvedValue([
      { cycle: '001', date: '20250101', filename: 'profile.png' },
    ]);

    renderComponent();

    const img = await waitFor(() => screen.getByAltText('product'));
    fireEvent.error(img);

    await waitFor(() => {
      expect(screen.getByAltText('not found icon')).toBeInTheDocument();
    });
  });
});

describe('ProductContent — Current Meters calendar view', () => {
  const currentMetersData = (view: string | null, subProductKey = 'currentMeters-shelf') =>
    ({
      ...mockArgoData,
      productChecks: { ...mockArgoData.productChecks, isArgo: false, isCurrentMeters: true },
      useProductId: subProductKey,
      mainProduct: { key: 'currentMeters' },
      subProduct: { key: subProductKey },
      currentMetersParams: { region: '01_Aust', date: '0000', property: 'vrms', depth: '1', deploymentPlot: '' },
      urlParams: { view },
    }) as unknown as ReturnType<typeof useProductContentData>;

  it('renders the deployment calendar when the view is calendar', async () => {
    vi.mocked(fetchCurrentMetersCalendarList).mockResolvedValue([
      {
        path: '/timeseries/ANMN_P54',
        productId: 'currentMetersCalendar-54',
        region: '',
        files: [{ name: 'NW_2025-28.gif' }],
      },
    ]);
    vi.mocked(useProductContentData).mockReturnValue(currentMetersData('calendar'));

    renderComponent();

    expect(await screen.findByAltText('Deployment calendar for North West 2025-28')).toBeInTheDocument();
    expect(fetchCurrentMetersCalendarList).toHaveBeenCalledWith('currentMetersCalendar-54');
  });

  it('keeps the deployment plots view when the calendar is not open', () => {
    vi.mocked(fetchCurrentMetersCalendarList).mockClear();
    vi.mocked(useProductContentData).mockReturnValue(currentMetersData(null));

    renderComponent();

    expect(screen.queryByRole('button', { name: 'Enlarge deployment calendar' })).not.toBeInTheDocument();
    expect(fetchCurrentMetersCalendarList).not.toHaveBeenCalled();
  });
});

describe('ProductContent — Filled SST date resolution', () => {
  it('uses the indexed URL hour while the date store catches up', () => {
    const client = createTestQueryClient();
    const product = 'fourHourSst-sstFilled';
    const latest = '2026030112';
    client.setQueryData(['dateList', product, 'Dongara'], [{ files: [{ name: latest + '.gif' }] }]);
    const view = (date: string | null, hour: number) => {
      vi.mocked(useProductContentData).mockReturnValue({
        ...mockArgoData,
        productChecks: { ...mockArgoData.productChecks, isArgo: false },
        mainProduct: { key: 'fourHourSst' },
        subProduct: { key: product },
        useProductId: product,
        useRegionCode: 'Dongara',
        regionData: { path: 'Dongara', scope: 'local', targetPath: 'local' },
        urlParams: { date },
        useDate: dayjs('2026-03-01').hour(hour),
      } as unknown as ReturnType<typeof useProductContentData>);
      return (
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/product/four-hour-sst/sst-filled?region=Dongara']}>
            <ProductContent />
          </MemoryRouter>
        </QueryClientProvider>
      );
    };

    const { rerender } = render(view(null, 0));
    expect(screen.getByTestId('loading-component')).toBeInTheDocument();
    rerender(view('2026030100', 0));
    expect(screen.queryByAltText('SST map')).not.toBeInTheDocument();
    rerender(view(latest, 0));
    const map = screen.getByAltText('SST map');
    expect(map).toHaveAttribute('src', expect.stringContaining('/Dongara/2026030112.gif'));
    rerender(view(latest, 12));
    expect(screen.getByAltText('SST map')).toBe(map);
  });
});

describe('ProductContent — SealCTD video', () => {
  // Same objects on every render, as in the app: a new one would reset the error by itself.
  const mainProduct = { key: 'sealCtd' };
  const subProduct = { key: 'sealCtd-sealTracks' };
  const sealTracksView = (region: string, date: string) => {
    vi.mocked(useProductContentData).mockReturnValue({
      ...mockArgoData,
      productChecks: { ...mockArgoData.productChecks, isArgo: false, isSealCtd: true },
      mainProduct,
      subProduct,
      useProductId: 'sealCtd-sealTracks',
      useRegionCode: region,
      regionData: { path: region, scope: 'local', targetPath: 'local' },
      useDate: dayjs(date),
      dateString: dayjs(date).format('YYYYMMDDHH'),
    } as unknown as ReturnType<typeof useProductContentData>);
    return (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[`/product/seal-ctd/tracks?region=${region}`]}>
          <ProductContent />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };
  const getSource = (container: HTMLElement) => container.querySelector('video > source');
  let client: ReturnType<typeof createTestQueryClient>;

  beforeEach(() => {
    client = createTestQueryClient();
    // ErrorImage only shows once the date list has loaded.
    client.setQueryData(['dateList', 'sealCtd-sealTracks', 'NSW'], [{ files: [{ name: '20120901.gif' }] }]);
    outletContext.showVideo = true;
  });

  afterEach(() => {
    outletContext.showVideo = false;
  });

  it('plays the movie for the selected region and year', () => {
    const { container } = render(sealTracksView('POLAR', '2025-06-01'));

    expect(getSource(container)).toHaveAttribute('src', '/resource/AATAMS/POLAR/tracks/tracks_2025.mp4');
  });

  it('returns to the map when video is turned off after an error', () => {
    const { container, rerender } = render(sealTracksView('NSW', '2012-09-01'));
    fireEvent.error(container.querySelector('video')!);
    expect(screen.getByAltText('not found icon')).toBeInTheDocument();

    outletContext.showVideo = false;
    rerender(sealTracksView('NSW', '2012-09-01'));

    expect(screen.queryByAltText('not found icon')).not.toBeInTheDocument();
    expect(screen.getByAltText('Seal tracks map')).toBeInTheDocument();
  });

  it('loads a new player when the region changes, but keeps it within the same year', () => {
    const { container, rerender } = render(sealTracksView('GAB', '2014-06-01'));
    const player = container.querySelector('video');

    rerender(sealTracksView('GAB', '2014-06-02'));
    expect(container.querySelector('video')).toBe(player);

    rerender(sealTracksView('NSW', '2014-06-02'));
    expect(container.querySelector('video')).not.toBe(player);
    expect(getSource(container)).toHaveAttribute('src', '/resource/AATAMS/NSW/tracks/tracks_2014.mp4');
  });
});
