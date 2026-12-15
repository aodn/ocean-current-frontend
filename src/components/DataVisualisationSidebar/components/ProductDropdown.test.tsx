import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import dayjs from 'dayjs';
import { RootProductID } from '@/types/product';
import { DateFormat } from '@/types/date';
import { LatestRegionDatesResponse } from '@/types/imageList';
import { regionLatestDatesKeys } from '@/services/hooks/useRegionLatestDates';
import useProductStore, { setProductId, setRegionCode } from '@/stores/product-store/productStore';
import { resetDateStore, setDate } from '@/stores/date-store/dateStore';
import ProductDropdown from './ProductDropdown';

it('navigates to Gliders without carrying date or region parameters or fetching latest dates', async () => {
  const user = userEvent.setup();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetchQuery = vi.spyOn(queryClient, 'fetchQuery');
  const router = createMemoryRouter(
    [
      { path: '/map/four-hour-sst/sst', element: <ProductDropdown mainProductKey="fourHourSst" /> },
      { path: '/map/gliders', element: <p>Gliders map</p> },
    ],
    { initialEntries: ['/map/four-hour-sst/sst?date=20261028&region=SE&property=temperature&depth=0'] },
  );

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  await user.click(screen.getByTestId('product-dropdown-toggle'));
  await user.click(screen.getByRole('menuitem', { name: 'Gliders' }));

  expect(await screen.findByText('Gliders map')).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/map/gliders');
  expect(router.state.location.search).toBe('');
  expect(fetchQuery).not.toHaveBeenCalled();
});

it('navigates to the Tidal Currents national map without carrying a date or fetching latest dates', async () => {
  const user = userEvent.setup();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetchQuery = vi.spyOn(queryClient, 'fetchQuery');
  const router = createMemoryRouter(
    [
      { path: '/product/four-hour-sst/sst', element: <ProductDropdown mainProductKey="fourHourSst" /> },
      { path: '/product/tidal-currents/speed', element: <p>Tidal Currents</p> },
      { path: '*', element: <ProductDropdown mainProductKey="fourHourSst" /> },
    ],
    { initialEntries: ['/product/four-hour-sst/sst?date=2026102800&region=SE'] },
  );

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  await user.click(screen.getByTestId('product-dropdown-toggle'));
  await user.click(screen.getByRole('menuitem', { name: 'Tidal Currents' }));

  await vi.waitFor(() => expect(router.state.location.search).toBe('?region=Aust'));
  expect(router.state.location.pathname).toContain('tidal-currents/speed');
  expect(fetchQuery).not.toHaveBeenCalled();
});

// Like DataVisualisationLayout, render the dropdown on the /product layout route, so product paths resolve under it
const productLayoutRoutes = (mainProductKey: RootProductID) => [
  { path: '/product', element: <ProductDropdown mainProductKey={mainProductKey} />, children: [{ path: '*' }] },
];

describe('switching to Argo', () => {
  const ARGO_LATEST = '20261130';

  const renderDropdown = (url: string, mainProductKey: RootProductID, latestDates?: LatestRegionDatesResponse) => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    if (latestDates) queryClient.setQueryData(regionLatestDatesKeys.byProductId('argo'), latestDates);
    const router = createMemoryRouter(productLayoutRoutes(mainProductKey), { initialEntries: [url] });
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    return { router };
  };

  const switchTo = async (label: string) => {
    const user = userEvent.setup();
    await user.click(screen.getByTestId('product-dropdown-toggle'));
    await user.click(screen.getByRole('menuitem', { name: label }));
  };

  // Argo's latest date is not tied to a region
  const argoLatestDates: LatestRegionDatesResponse = {
    productId: 'argo',
    regionLatestDates: [{ region: '', latestDate: ARGO_LATEST, path: '' }],
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 4, 10, 0) });
  });

  afterEach(() => {
    vi.useRealTimers();
    resetDateStore();
  });

  it("uses Argo's region-less latest date when the current date is after it", async () => {
    setProductId('sixDaySst-sst');
    setRegionCode('SE');
    setDate(dayjs('20261203', DateFormat.DAY));
    const url = '/product/six-day-sst/sst?region=SE&date=20261203';
    const { router } = renderDropdown(url, 'sixDaySst', argoLatestDates);

    await switchTo('Argo');

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/product/argo'));
    expect(new URLSearchParams(router.state.location.search).get('date')).toBe(ARGO_LATEST);
  });

  it('resolves the latest date from a fresh SST page without a date or region', async () => {
    useProductStore.setState(useProductStore.getInitialState());
    const { router } = renderDropdown('/product/six-day-sst/sst', 'sixDaySst', argoLatestDates);

    await switchTo('Argo');

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/product/argo'));
    expect(new URLSearchParams(router.state.location.search).get('date')).toBe(ARGO_LATEST);
    expect(new URLSearchParams(router.state.location.search).has('region')).toBe(false);
  });

  it('carries a current date that Argo has', async () => {
    setProductId('sixDaySst-sst');
    setRegionCode('SE');
    setDate(dayjs('20261001', DateFormat.DAY));
    const url = '/product/six-day-sst/sst?region=SE&date=20261001';
    const { router } = renderDropdown(url, 'sixDaySst', argoLatestDates);

    await switchTo('Argo');

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/product/argo'));
    expect(new URLSearchParams(router.state.location.search).get('date')).toBe('20261001');
  });

  it("opens Argo on its latest date from the undated national Tidal map, not the store's starting date", async () => {
    setProductId('tidalCurrents-spd');
    setRegionCode('Aust');
    // The store starts on yesterday, and the national map has no date to replace it
    resetDateStore();
    const { router } = renderDropdown('/product/tidal-currents/speed?region=Aust', 'tidalCurrents', argoLatestDates);

    await switchTo('Argo');

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/product/argo'));
    expect(new URLSearchParams(router.state.location.search).get('date')).toBe(ARGO_LATEST);
  });
});

describe('switching from a page with no date', () => {
  afterEach(() => {
    resetDateStore();
  });

  it("sends no date when the next product has no latest date for the region, rather than the store's date", async () => {
    const user = userEvent.setup();
    setProductId('tidalCurrents-spd');
    setRegionCode('Aust');
    resetDateStore();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData<LatestRegionDatesResponse>(regionLatestDatesKeys.byProductId('sixDaySst-sst'), {
      productId: 'sixDaySst-sst',
      regionLatestDates: [{ region: 'SE', latestDate: '20261120', path: '' }],
    });
    const router = createMemoryRouter(productLayoutRoutes('tidalCurrents'), {
      initialEntries: ['/product/tidal-currents/speed?region=Aust'],
    });
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await user.click(screen.getByTestId('product-dropdown-toggle'));
    await user.click(screen.getByRole('menuitem', { name: 'Daily SST (6-day composite)' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toContain('six-day-sst'));
    expect(new URLSearchParams(router.state.location.search).get('date')).toBeNull();
  });

  // "All time" is a filter, not a date: the store's 1 Jan 2022 is a date the user never picked
  it('treats Current Meters "All time" as no date, rather than carrying the store\'s date', async () => {
    const user = userEvent.setup();
    setProductId('currentMeters-mooredInstrumentArray');
    setRegionCode('01_Aust');
    setDate(dayjs('20220101', DateFormat.DAY));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData<LatestRegionDatesResponse>(regionLatestDatesKeys.byProductId('sixDaySst-sst'), {
      productId: 'sixDaySst-sst',
      regionLatestDates: [{ region: 'SE', latestDate: '20261120', path: '' }],
    });
    const router = createMemoryRouter(productLayoutRoutes('currentMeters'), {
      initialEntries: ['/product/current-meters/moored-instrument-array?region=01_Aust&date=0000'],
    });
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await user.click(screen.getByTestId('product-dropdown-toggle'));
    await user.click(screen.getByRole('menuitem', { name: 'Daily SST (6-day composite)' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toContain('six-day-sst'));
    expect(new URLSearchParams(router.state.location.search).get('date')).toBeNull();
  });
});

// Seal CTD years look like the Current Meters year filters, but the user picked them as dates
it.each([
  ['Seal CTD timeseries', 'sealCtd-timeseriesTemperature', 'sealCtd', '/product/seal-ctd/timeseries-temperature'],
  ['Seal CTD Tags', 'sealCtdTags-timeseries', 'sealCtdTags', '/product/seal-ctd-tags/timeseries'],
] as const)('carries a %s year to 6-day SST', async (_, productId, mainProductKey, path) => {
  const user = userEvent.setup();
  setProductId(productId);
  setRegionCode('POLAR');
  setDate(dayjs('20240101', DateFormat.DAY));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData<LatestRegionDatesResponse>(regionLatestDatesKeys.byProductId('sixDaySst-sst'), {
    productId: 'sixDaySst-sst',
    regionLatestDates: [{ region: 'SE', latestDate: '20261120', path: '' }],
  });
  const router = createMemoryRouter(productLayoutRoutes(mainProductKey), {
    initialEntries: [`${path}?region=POLAR&date=2024`],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  await user.click(screen.getByTestId('product-dropdown-toggle'));
  await user.click(screen.getByRole('menuitem', { name: 'Daily SST (6-day composite)' }));

  await vi.waitFor(() => expect(router.state.location.pathname).toContain('six-day-sst'));
  expect(new URLSearchParams(router.state.location.search).get('date')).toBe('20240101');
  resetDateStore();
});

describe('switching to SWOT', () => {
  const renderAndSwitch = async (url: string, mainProductKey: RootProductID) => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const fetchQuery = vi.spyOn(queryClient, 'fetchQuery');
    const router = createMemoryRouter(productLayoutRoutes(mainProductKey), { initialEntries: [url] });
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await user.click(screen.getByTestId('product-dropdown-toggle'));
    await user.click(screen.getByRole('menuitem', { name: 'SWOT (experimental)' }));
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/product/swot-gsla/ssh'));
    return { params: new URLSearchParams(router.state.location.search), fetchQuery };
  };

  afterEach(() => {
    resetDateStore();
  });

  it.each([
    ['6-day SST', 'sixDaySst-sst', 'sixDaySst', '/product/six-day-sst/sst?region=SE&date=20260426', '20260426000000'],
    [
      '4h SST',
      'fourHourSst-sst',
      'fourHourSst',
      '/product/four-hour-sst/sst?region=SE&date=2026042614',
      '20260426140000',
    ],
  ] as const)(
    'carries the %s date, so the date list lands on the nearest pass',
    async (_, productId, mainProductKey, url, expected) => {
      setProductId(productId);
      setRegionCode('SE');
      const date = new URLSearchParams(url.split('?')[1]).get('date')!;
      setDate(dayjs(date, date.length === 8 ? DateFormat.DAY : DateFormat.HOUR));

      const { params, fetchQuery } = await renderAndSwitch(url, mainProductKey);

      expect(params.get('date')).toBe(expected);
      expect(params.get('region')).toBe('Au');
      expect(fetchQuery).not.toHaveBeenCalled();
    },
  );

  // Even 2024, which SWOT covers, is a filter rather than a date the user picked
  it.each([
    ['All time', '0000', '20220101'],
    ['the 2007 filter', '2007', '20070101'],
    ['the 2024 filter', '2024', '20240101'],
  ])('lands on the latest SWOT pass from Current Meters %s', async (_, dateParam, storeDate) => {
    setProductId('currentMeters-mooredInstrumentArray');
    setRegionCode('01_Aust');
    setDate(dayjs(storeDate, DateFormat.DAY));

    const { params } = await renderAndSwitch(
      `/product/current-meters/moored-instrument-array?region=01_Aust&date=${dateParam}`,
      'currentMeters',
    );

    // No date, so the date list opens on the latest pass
    expect(params.has('date')).toBe(false);
    expect(params.get('region')).toBe('Au');
  });

  it('lands on the latest pass from a page with no date', async () => {
    setProductId('tidalCurrents-spd');
    setRegionCode('Aust');
    resetDateStore();

    const { params, fetchQuery } = await renderAndSwitch('/product/tidal-currents/speed?region=Aust', 'tidalCurrents');

    expect(params.has('date')).toBe(false);
    expect(params.get('region')).toBe('Au');
    expect(fetchQuery).not.toHaveBeenCalled();
  });
});
