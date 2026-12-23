import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, useLocation } from 'react-router';
import '@/configs/dayjs';
import { useDateList, useQueryParams, useArgoProductValidQueryParams } from '@/hooks';
import useProductCheck from '@/stores/product-store/hooks/useProductCheck';
import useProductStore, { setIsProductImageLoading } from '@/stores/product-store/productStore';
import useCurrentMetersStore from '@/stores/current-meters-store/currentMeters';
import { useRegionLatestDates } from '@/services/hooks';
import { useShowProductOverMap } from '@/stores/product-store/hooks/useShowProductOverMap';
import { useTidalCurrentPoint } from '@/pages/DataView/product-content/hooks/useTidalCurrentPoint';
import ProductMenuBar from './ProductMenuBar';

vi.mock('@/components/VideoCreation', () => ({
  default: () => <div>Download</div>,
}));

vi.mock('../DatePagination', () => ({
  default: () => <div data-testid="date-pagination" />,
}));

vi.mock('@/stores/product-store/hooks/useProductCheck', () => ({
  default: vi.fn(),
}));

vi.mock('@/stores/product-store/productStore', () => ({
  default: vi.fn((selector: (state: unknown) => unknown) =>
    selector({ productParams: { productId: 'sixDaySst-climatology' }, isProductImageLoading: false }),
  ),
  setIsProductImageLoading: vi.fn(),
}));

vi.mock('@/stores/product-store/hooks/useProductDateFormat', () => ({
  default: vi.fn(() => 'MM'),
}));

vi.mock('@/stores/product-store/hooks/useShowProductOverMap', () => ({
  useShowProductOverMap: vi.fn(() => true),
}));

vi.mock('@/stores/current-meters-store/currentMeters', () => ({
  default: vi.fn(() => ({ date: '', property: '', depth: '', region: '', deploymentPlot: '' })),
  initialState: {},
  resetCurrentMetersStore: vi.fn(),
  setCurrentMetersDate: vi.fn(),
}));

vi.mock('@/stores/argo-store/argoStore', () => ({
  default: vi.fn((selector: (state: unknown) => unknown) => selector({ argoProfileCycles: [] })),
}));

vi.mock('@/services/hooks', () => ({
  useRegionLatestDates: vi.fn(),
}));

vi.mock('@/pages/DataView/product-content/hooks/useTidalCurrentPoint', () => ({
  useTidalCurrentPoint: vi.fn(),
}));

vi.mock('@/hooks', () => ({
  useDateList: vi.fn(),
  useQueryParams: vi.fn(),
  useArgoProductValidQueryParams: vi.fn(),
  useOutsideClick: vi.fn(),
}));

const ALL_MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((date) => ({
  date,
}));

const LocationSearch = () => <div data-testid="location-search">{useLocation().search}</div>;

const renderComponent = (url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <ProductMenuBar setShowVideo={vi.fn()} setShowMap={vi.fn()} />
      <LocationSearch />
    </MemoryRouter>,
  );

describe('ProductMenuBar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.skip('should render successfully with correct date', () => {
    renderComponent();
    const dateElement = screen.getByText('13 Jun 24');
    expect(dateElement).toBeInTheDocument();
  });

  it.skip('should display navigation arrows', () => {
    renderComponent();
    const rightArrow = screen.getByRole('button', {
      name: /right arrow icon/i,
    });
    const leftArrow = screen.getByRole('button', { name: /left arrow icon/i });
    expect(rightArrow).toBeInTheDocument();
    expect(leftArrow).toBeInTheDocument();
  });

  it.skip('should display video creation component', () => {
    renderComponent();
    const downloadElement = screen.getByText('Download');
    expect(downloadElement).toBeInTheDocument();
  });

  describe('handleReset - climatology', () => {
    beforeEach(() => {
      vi.useFakeTimers();

      vi.mocked(useProductCheck).mockReturnValue({
        isClimatology: true,
        isArgo: false,
        isCurrentMeters: false,
        isCurrentMetersMooredInstrumentArray: false,
        isMonthlyMeans: false,
        isEACMooringArray: false,
        isTidalCurrents: false,
        isSealCtd: false,
        isSealCtdTags: false,
        isSurfaceWaves: false,
        isSurfaceWavesBuoyTimeseries: false,
        isRegionRequired: true,
      } as ReturnType<typeof useProductCheck>);

      vi.mocked(useArgoProductValidQueryParams).mockReturnValue({
        isArgoValid: false,
      } as ReturnType<typeof useArgoProductValidQueryParams>);

      vi.mocked(useRegionLatestDates).mockReturnValue({
        data: undefined,
        isLoading: false,
      } as ReturnType<typeof useRegionLatestDates>);

      vi.mocked(useTidalCurrentPoint).mockReturnValue({
        isTidalCurrentsPointSelected: false,
      } as ReturnType<typeof useTidalCurrentPoint>);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('resets to the month matching the current system month', () => {
      vi.setSystemTime(new Date('2024-04-15')); // April → month 3 (0-indexed)
      const mockUpdateQueryParams = vi.fn();
      vi.mocked(useQueryParams).mockReturnValue({
        updateQueryParams: mockUpdateQueryParams,
        updateQueryParamsAndNavigate: vi.fn(),
      } as unknown as ReturnType<typeof useQueryParams>);
      vi.mocked(useDateList).mockReturnValue({
        isLoading: false,
        dateList: ALL_MONTHS,
      } as ReturnType<typeof useDateList>);

      renderComponent();
      fireEvent.click(screen.getByRole('button', { name: 'Reset to latest date' }));

      expect(mockUpdateQueryParams).toHaveBeenCalledWith({ date: '04' });
    });

    it('falls back to the last date in the list when the current month is not available', () => {
      vi.setSystemTime(new Date('2024-04-15')); // April
      const mockUpdateQueryParams = vi.fn();
      vi.mocked(useQueryParams).mockReturnValue({
        updateQueryParams: mockUpdateQueryParams,
        updateQueryParamsAndNavigate: vi.fn(),
      } as unknown as ReturnType<typeof useQueryParams>);
      // dateList without April ('04')
      vi.mocked(useDateList).mockReturnValue({
        isLoading: false,
        dateList: ALL_MONTHS.filter((d) => d.date !== '04'),
      } as ReturnType<typeof useDateList>);

      renderComponent();
      fireEvent.click(screen.getByRole('button', { name: 'Reset to latest date' }));

      expect(mockUpdateQueryParams).toHaveBeenCalledWith({ date: '12' });
    });
  });

  describe('Current Meters year dropdown', () => {
    beforeEach(() => {
      vi.mocked(useProductCheck).mockReturnValue({ isCurrentMeters: true } as ReturnType<typeof useProductCheck>);
      vi.mocked(useProductStore).mockImplementation(((selector: (state: unknown) => unknown) =>
        selector({
          productParams: { productId: 'currentMeters-mooredInstrumentArray' },
          isProductImageLoading: false,
        })) as unknown as typeof useProductStore);
      vi.mocked(useArgoProductValidQueryParams).mockReturnValue({ isArgoValid: false } as ReturnType<
        typeof useArgoProductValidQueryParams
      >);
      vi.mocked(useRegionLatestDates).mockReturnValue({ data: undefined, isLoading: false } as ReturnType<
        typeof useRegionLatestDates
      >);
      vi.mocked(useTidalCurrentPoint).mockReturnValue({ isTidalCurrentsPointSelected: false } as ReturnType<
        typeof useTidalCurrentPoint
      >);
      vi.mocked(useQueryParams).mockReturnValue({
        updateQueryParams: vi.fn(),
        updateQueryParamsAndNavigate: vi.fn(),
      } as unknown as ReturnType<typeof useQueryParams>);
      vi.mocked(useDateList).mockReturnValue({ isLoading: false, dateList: [] } as unknown as ReturnType<
        typeof useDateList
      >);
    });

    afterEach(() => vi.mocked(setIsProductImageLoading).mockClear());

    const mockStoreDate = (date: string) =>
      vi.mocked(useCurrentMetersStore).mockReturnValue({
        date,
        property: '',
        depth: '',
        region: '',
        deploymentPlot: '',
      } as unknown as ReturnType<typeof useCurrentMetersStore>);

    const yearOptions = (selectedLabel: string) => {
      fireEvent.click(screen.getByRole('button', { name: selectedLabel }));
      return screen.getAllByRole('menuitem').map((item) => item.textContent);
    };

    it('offers every year on the Moored Instrument Array overview', () => {
      mockStoreDate('0000');
      renderComponent('/product/current-meters/moored-instrument-array');
      expect(yearOptions('All time').length).toBeGreaterThan(1);
    });

    it('shows "All time" in the calendar even when the link has a year', () => {
      mockStoreDate('2024');
      renderComponent('/product/current-meters/moored-instrument-array?view=calendar&date=2024');
      expect(screen.getByRole('button', { name: 'All time' })).toBeInTheDocument();
    });

    it('keeps the calendar open when "All time" is picked', () => {
      mockStoreDate('2024');
      renderComponent('/product/current-meters/moored-instrument-array?view=calendar&date=2024');

      fireEvent.click(screen.getByRole('button', { name: 'All time' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'All time' }));

      expect(screen.getByTestId('location-search')).toHaveTextContent('view=calendar');
      expect(setIsProductImageLoading).not.toHaveBeenCalled();
    });

    it('only offers "All time" in the deployment calendar', () => {
      mockStoreDate('0000');
      renderComponent('/product/current-meters/moored-instrument-array?view=calendar');
      expect(yearOptions('All time')).toEqual(['All time']);
    });
  });

  describe('Video mode when the product changes', () => {
    const setShowVideo = vi.fn();

    const mockProduct = (productId: string) => {
      vi.mocked(useProductCheck).mockReturnValue({ isSealCtd: productId.startsWith('sealCtd-') } as ReturnType<
        typeof useProductCheck
      >);
      vi.mocked(useProductStore).mockImplementation(((selector: (state: unknown) => unknown) =>
        selector({ productParams: { productId }, isProductImageLoading: false })) as unknown as typeof useProductStore);
    };

    const menuBar = (showVideo: boolean) => (
      <MemoryRouter>
        <ProductMenuBar showVideo={showVideo} setShowVideo={setShowVideo} setShowMap={vi.fn()} />
      </MemoryRouter>
    );

    beforeEach(() => {
      setShowVideo.mockClear();
      vi.mocked(useShowProductOverMap).mockReturnValue(true);
      vi.mocked(useCurrentMetersStore).mockReturnValue({ date: '' } as ReturnType<typeof useCurrentMetersStore>);
      vi.mocked(useArgoProductValidQueryParams).mockReturnValue({ isArgoValid: false } as ReturnType<
        typeof useArgoProductValidQueryParams
      >);
      vi.mocked(useRegionLatestDates).mockReturnValue({ data: undefined, isLoading: false } as ReturnType<
        typeof useRegionLatestDates
      >);
      vi.mocked(useTidalCurrentPoint).mockReturnValue({ isTidalCurrentsPointSelected: false } as ReturnType<
        typeof useTidalCurrentPoint
      >);
      vi.mocked(useQueryParams).mockReturnValue({
        updateQueryParams: vi.fn(),
        updateQueryParamsAndNavigate: vi.fn(),
      } as unknown as ReturnType<typeof useQueryParams>);
      vi.mocked(useDateList).mockReturnValue({ isLoading: false, dateList: [] } as unknown as ReturnType<
        typeof useDateList
      >);
    });

    it('turns video off when the new product has no video', () => {
      mockProduct('sealCtd-sealTracks');
      const { rerender } = render(menuBar(true));
      expect(setShowVideo).not.toHaveBeenCalled();

      mockProduct('sealCtd-timeseriesTemperature');
      rerender(menuBar(true));

      expect(setShowVideo).toHaveBeenCalledExactlyOnceWith(false);
    });

    it('keeps video on when the new product also has video', () => {
      mockProduct('sixDaySst-sst');
      const { rerender } = render(menuBar(true));

      mockProduct('fourHourSst-sst');
      rerender(menuBar(true));

      expect(screen.getByRole('button', { name: 'Toggle video' })).toBeEnabled();
      expect(setShowVideo).not.toHaveBeenCalled();
    });
  });
});
