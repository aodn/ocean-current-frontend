import '@/configs/dayjs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import dayjs from 'dayjs';
import { createMemoryRouter, MemoryRouter, RouterProvider, useSearchParams } from 'react-router';
import { DateFormat, DateItem } from '@/types/date';
import { ProductID } from '@/types/product';
import { ArgoProfileCycle } from '@/types/argo';
import { FISHSOOP_FINDER_START_DATE } from '@/constants/fishSoop';
import { useDateListNavigation, useDateNavigation } from './useDateNavigation';

let mockArgoProfiles: ArgoProfileCycle[] = [];

vi.mock('@/stores/argo-store/argoStore', () => ({
  useArgoStore: (selector: (state: { argoProfileCycles: ArgoProfileCycle[] }) => unknown) =>
    selector({ argoProfileCycles: mockArgoProfiles }),
}));

const PROFILES: ArgoProfileCycle[] = [
  { date: '20250523', cycle: '25', filename: '20250523_5905578_25.gif' },
  { date: '20260521', cycle: '62', filename: '20260521_5905578_62.gif' },
];
const DATES: DateItem[] = PROFILES.map((p) => ({ date: p.date }));

let resolvedCurrentDate = '';

interface HarnessProps {
  availableDates: DateItem[];
  productId?: ProductID;
  dateFormat?: DateFormat;
  isDateListLoading?: boolean;
}

const Harness: React.FC<HarnessProps> = ({
  availableDates,
  productId,
  dateFormat = DateFormat.DAY,
  isDateListLoading,
}) => {
  const { currentDate } = useDateListNavigation({ dateFormat, availableDates, productId, isDateListLoading });
  const [params] = useSearchParams();
  resolvedCurrentDate = currentDate.format(dateFormat);
  return <div data-testid="url-date">{params.get('date') ?? 'none'}</div>;
};

const UrlDate: React.FC = () => {
  const [params] = useSearchParams();
  return <div data-testid="url-date">{params.get('date') ?? 'none'}</div>;
};

const renderAtUrl = (url: string, availableDates: DateItem[], productId?: ProductID, dateFormat?: DateFormat) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Harness availableDates={availableDates} productId={productId} dateFormat={dateFormat} />
    </MemoryRouter>,
  );

describe('useDateListNavigation — Argo cycle-to-date resolution', () => {
  beforeEach(() => {
    mockArgoProfiles = [];
    resolvedCurrentDate = '';
  });

  it('resolves the date from the cycle when date param is missing, and writes it to the URL', async () => {
    mockArgoProfiles = PROFILES;
    renderAtUrl('/product/argo?wmoid=5905578&cycle=25', DATES, 'argo');

    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent('20250523'));
    expect(resolvedCurrentDate).toBe('20250523');
  });

  it('does not fall back to the latest date while profiles are still loading (cycle present)', async () => {
    mockArgoProfiles = []; // profiles not populated yet
    renderAtUrl('/product/argo?wmoid=5905578&cycle=25', DATES, 'argo');

    // Let React effects flush on a macrotask, then assert the URL was NOT overwritten.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId('url-date')).toHaveTextContent('none');
    expect(resolvedCurrentDate).toBe(dayjs().format('YYYYMMDD'));
  });

  it('still falls back to the latest available date when no cycle is present (non-argo path)', async () => {
    renderAtUrl('/product/six-day-sst/sst', DATES, 'sixDaySst-sst');

    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent('20260521'));
    expect(resolvedCurrentDate).toBe('20260521');
  });
});

describe('useDateListNavigation — Tidal Currents map date fallback', () => {
  const TIDAL_DATES: DateItem[] = [{ date: '202611200000' }, { date: '202611200100' }, { date: '202611200200' }];

  beforeEach(() => {
    resolvedCurrentDate = '';
  });

  it('falls back to the newest map when the requested date is missing from the index', async () => {
    renderAtUrl(
      '/product/tidal-currents/spd?region=Darwin&date=202611200030',
      TIDAL_DATES,
      'tidalCurrents-spd',
      DateFormat.MINUTE,
    );

    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent('202611200200'));
    expect(resolvedCurrentDate).toBe('202611200200');
  });

  it('keeps the requested date when it exists in the index', async () => {
    renderAtUrl(
      '/product/tidal-currents/sea-level?region=Darwin&date=202611200100',
      TIDAL_DATES,
      'tidalCurrents-sl',
      DateFormat.MINUTE,
    );

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId('url-date')).toHaveTextContent('202611200100');
    expect(resolvedCurrentDate).toBe('202611200100');
  });

  it('leaves the requested date unchanged when the index is empty', async () => {
    renderAtUrl(
      '/product/tidal-currents/spd?region=Darwin&date=202611200030',
      [],
      'tidalCurrents-spd',
      DateFormat.MINUTE,
    );

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId('url-date')).toHaveTextContent('202611200030');
  });

  it('still uses the nearest-date search for other products', async () => {
    const HOURLY_DATES: DateItem[] = [{ date: '2026111000' }, { date: '2026111500' }, { date: '2026112000' }];
    renderAtUrl('/product/four-hour-sst/sst?date=2026111400', HOURLY_DATES, 'fourHourSst-sst', DateFormat.HOUR);

    // The date has an hour, so the closest map wins (15th, 1 day away), not the latest past one
    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent('2026111500'));
    expect(resolvedCurrentDate).toBe('2026111500');
  });
});

describe('useDateListNavigation — 4h SST closest map', () => {
  // West-coast maps (e.g. Ningaloo) are at 00/04/08/12/16/20h
  const WEST_COAST_DATES: DateItem[] = ['00', '04', '08', '12', '16', '20'].map((hour) => ({
    date: `20251201${hour}`,
  }));
  const getUrlDate = () => screen.getByTestId('url-date');

  beforeEach(() => {
    // 11am, so the wall-clock rule would pick the 12h map. Only the clock is fixed, so waitFor keeps working.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2025, 11, 8, 11, 0) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lands on the earlier west-coast map when switching from the east coast', async () => {
    renderAtUrl(
      '/product/four-hour-sst/sst-filled?region=Ningaloo&date=2025120106',
      WEST_COAST_DATES,
      'fourHourSst-sstFilled',
      DateFormat.HOUR,
    );

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('2025120104'));
    expect(resolvedCurrentDate).toBe('2025120104');
  });

  it('lands on the later east-coast map when switching from the west coast', async () => {
    const EAST_COAST_DATES: DateItem[] = ['02', '06', '10', '14', '18', '22'].map((hour) => ({
      date: `20251201${hour}`,
    }));
    renderAtUrl(
      '/product/four-hour-sst/sst-filled?region=Brisbane&date=2025120104',
      EAST_COAST_DATES,
      'fourHourSst-sstFilled',
      DateFormat.HOUR,
    );

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('2025120106'));
  });

  it('still uses the wall-clock hour when the date has no time (6-day SST → 4h SST)', async () => {
    renderAtUrl(
      '/product/four-hour-sst/sst-filled?region=Ningaloo&date=20251201',
      WEST_COAST_DATES,
      'fourHourSst-sstFilled',
      DateFormat.HOUR,
    );

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('2025120112'));
  });
});

describe('useDateListNavigation — SWOT SSH closest pass (#558)', () => {
  // Real Tas passes from edge
  const TAS_PASSES: DateItem[] = ['20260425055909', '20260426055940', '20260427060011', '20260427190801'].map(
    (date) => ({ date }),
  );
  const getUrlDate = () => screen.getByTestId('url-date');

  it('lands on the same-day pass when switching region from Au', async () => {
    renderAtUrl('/product/swot-gsla/ssh?region=Tas&date=20260426205024', TAS_PASSES, 'swotGsla-ssh', DateFormat.SECOND);

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('20260426055940'));
    expect(resolvedCurrentDate).toBe('20260426055940');
  });

  it('keeps a date that is in the list', async () => {
    renderAtUrl('/product/swot-gsla/ssh?region=Tas&date=20260427190801', TAS_PASSES, 'swotGsla-ssh', DateFormat.SECOND);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(getUrlDate()).toHaveTextContent('20260427190801');
    expect(resolvedCurrentDate).toBe('20260427190801');
  });

  it("lands on the day's first pass when the date has no time", async () => {
    renderAtUrl('/product/swot-gsla/ssh?region=Tas&date=20260426', TAS_PASSES, 'swotGsla-ssh', DateFormat.SECOND);

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('20260426055940'));
    expect(resolvedCurrentDate).toBe('20260426055940');
  });

  it("does not cut the date to the previous product's format while switching from 6-day SST", async () => {
    // The dropdown has pushed the SWOT URL, but the product store still says 6-day SST
    const SST_DAYS: DateItem[] = ['20260425', '20260426', '20260427'].map((date) => ({ date }));
    renderAtUrl('/product/swot-gsla/ssh?region=Au&date=20260427190801', SST_DAYS, 'sixDaySst-sst', DateFormat.DAY);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(getUrlDate()).toHaveTextContent('20260427190801');
  });
});

describe('useDateListNavigation — SWOT SSH lands on the latest pass (#10132)', () => {
  const AU_PASSES: DateItem[] = ['20261206184955', '20261207193310', '20261208195650'].map((date) => ({ date }));
  const getUrlDate = () => screen.getByTestId('url-date');

  it('writes the latest pass to a SWOT URL with no date', async () => {
    renderAtUrl('/product/swot-gsla/ssh?region=Au', AU_PASSES, 'swotGsla-ssh', DateFormat.SECOND);

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('20261208195650'));
    expect(resolvedCurrentDate).toBe('20261208195650');
  });

  it("does not write the previous product's latest date while switching from 6-day SST", async () => {
    // The navbar link has pushed the SWOT URL, but the product store still says 6-day SST
    const SST_DAYS: DateItem[] = ['20261209', '20261210', '20261211'].map((date) => ({ date }));
    renderAtUrl('/product/swot-gsla/ssh?region=Au', SST_DAYS, 'sixDaySst-sst', DateFormat.DAY);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(getUrlDate()).toHaveTextContent('none');
  });
});

describe('useDateListNavigation — Tidal Currents station month fallback', () => {
  const MONTHS: DateItem[] = [{ date: '202601' }, { date: '202602' }, { date: '202603' }];
  const STATION_URL = '/product/tidal-currents/speed?region=Bass&point=UTas_ARENA_CW1&date=';

  beforeEach(() => {
    resolvedCurrentDate = '';
  });

  it.each([
    ['a later month', '202604'],
    ['an earlier month', '202512'],
    ['an invalid month', '202613'],
    ['an unparseable date', 'abc'],
    ['a map timestamp in a missing month', '202604010130'],
  ])('falls back to the newest month for %s', async (_, date) => {
    renderAtUrl(STATION_URL + date, MONTHS, 'tidalCurrents-spd', DateFormat.MONTH);

    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent(/^202603$/));
    expect(resolvedCurrentDate).toBe('202603');
  });

  it('falls back to the newest month for a gap in the middle of the list', async () => {
    renderAtUrl(
      STATION_URL.replace('/speed', '/sea-level') + '202602',
      [{ date: '202601' }, { date: '202603' }],
      'tidalCurrents-sl',
      DateFormat.MONTH,
    );

    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent('202603'));
  });

  it('keeps the requested month when the station has it', async () => {
    renderAtUrl(STATION_URL + '202602', MONTHS, 'tidalCurrents-spd', DateFormat.MONTH);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId('url-date')).toHaveTextContent('202602');
    expect(resolvedCurrentDate).toBe('202602');
  });

  it('reduces a map timestamp to its month when the station has it', async () => {
    renderAtUrl(STATION_URL + '202602150130', MONTHS, 'tidalCurrents-spd', DateFormat.MONTH);

    await waitFor(() => expect(screen.getByTestId('url-date')).toHaveTextContent(/^202602$/));
    expect(resolvedCurrentDate).toBe('202602');
  });

  it('leaves the URL unchanged and stays in list mode when the station has no months', async () => {
    const { result } = renderHook(
      () => useDateNavigation({ availableDates: [], dateFormat: DateFormat.MONTH, productId: 'tidalCurrents-spd' }),
      {
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={[STATION_URL + '202604']}>
            {children}
            <UrlDate />
          </MemoryRouter>
        ),
      },
    );

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(result.current.navigationMode).toBe('dateList');
    expect(screen.getByTestId('url-date')).toHaveTextContent('202604');
  });

  it('does not change month dates of other products', async () => {
    renderAtUrl('/product/monthly-means/30-day?date=201001', MONTHS, 'monthlyMeans-30day', DateFormat.MONTH);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId('url-date')).toHaveTextContent('201001');
  });
});

describe('useDateListNavigation — Tidal Currents default map date', () => {
  const url = '/product/tidal-currents/speed?region=Bass';
  const TIDAL_DATES: DateItem[] = [
    { date: '202611240900' },
    { date: '202611241000' },
    { date: '202611241100' },
    { date: '202704020100' },
  ];
  const getUrlDate = () => screen.getByTestId('url-date');

  beforeEach(() => {
    // Only the clock is fixed, so waitFor keeps working
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 24, 10, 40) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes the map closest to now to the URL instead of the furthest prediction', async () => {
    renderAtUrl(url, TIDAL_DATES, 'tidalCurrents-spd', DateFormat.MINUTE);

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('202611241100'));
    expect(resolvedCurrentDate).toBe('202611241100');
  });

  it('prefers the earlier map when two are equally close', async () => {
    vi.setSystemTime(new Date(2026, 10, 24, 10, 30));
    renderAtUrl(url.replace('/speed', '/sea-level'), TIDAL_DATES, 'tidalCurrents-sl', DateFormat.MINUTE);

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('202611241000'));
  });

  it('waits for the indexed list before writing the date', async () => {
    const renderHarness = (isDateListLoading: boolean) => (
      <MemoryRouter initialEntries={[url]}>
        <Harness
          availableDates={isDateListLoading ? [] : TIDAL_DATES}
          productId="tidalCurrents-spd"
          dateFormat={DateFormat.MINUTE}
          isDateListLoading={isDateListLoading}
        />
      </MemoryRouter>
    );
    const { rerender } = render(renderHarness(true));
    expect(getUrlDate()).toHaveTextContent('none');

    rerender(renderHarness(false));
    await waitFor(() => expect(getUrlDate()).toHaveTextContent('202611241100'));
  });

  it('does not invent a date when the list is empty, as for the national map', () => {
    renderAtUrl('/product/tidal-currents/speed?region=Aust', [], 'tidalCurrents-spd', DateFormat.MINUTE);

    expect(getUrlDate()).toHaveTextContent('none');
  });

  it("does not write the previous product's date to the Tidal Currents URL", () => {
    renderAtUrl('/product/tidal-currents/speed?region=Aust', DATES, 'sixDaySst-sst');

    expect(getUrlDate()).toHaveTextContent('none');
  });
});

describe('useDateNavigation — date range correction', () => {
  type DateRange = { startDate: Date; endDate: Date };

  interface RangeHarnessProps {
    dateRange?: DateRange;
    productId: ProductID;
    isDateRangeEndFallback?: boolean;
  }

  const RangeHarness: React.FC<RangeHarnessProps> = ({ dateRange, productId, isDateRangeEndFallback }) => {
    const { dateRangeNavigation } = useDateNavigation({
      dateFormat: DateFormat.DAY,
      dateRange,
      productId,
      isDateRangeEndFallback,
    });
    resolvedCurrentDate = dateRangeNavigation.currentDate.format(DateFormat.DAY);
    return <UrlDate />;
  };

  const renderRange = (url: string, props: RangeHarnessProps) => {
    const router = createMemoryRouter([{ path: '*', element: <RangeHarness {...props} /> }], {
      initialEntries: [url],
    });
    render(<RouterProvider router={router} />);
    return router;
  };

  const toDate = (date: string) => dayjs(date, DateFormat.DAY).toDate();
  const ARGO_RANGE: DateRange = { startDate: toDate('20100101'), endDate: toDate('20261130') };
  // Every other product's range ends now
  const openRange = (start = '20100101'): DateRange => ({ startDate: toDate(start), endDate: new Date() });
  const getUrlDate = () => screen.getByTestId('url-date');
  const flushEffects = () => new Promise((resolve) => setTimeout(resolve, 50));

  beforeEach(() => {
    resolvedCurrentDate = '';
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 4, 10, 0) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes a date after Argo's latest date to the URL as the latest date, replacing the history entry", async () => {
    const router = renderRange('/product/argo?region=Aust&date=20261203', { dateRange: ARGO_RANGE, productId: 'argo' });

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('20261130'));
    expect(resolvedCurrentDate).toBe('20261130');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(router.state.location.search).toBe('?region=Aust&date=20261130');
  });

  it('writes a date before the start of the range to the URL as the end date', async () => {
    renderRange('/product/argo?date=20091231', { dateRange: ARGO_RANGE, productId: 'argo' });

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('20261130'));
  });

  it('keeps a date inside the range', async () => {
    const router = renderRange('/product/argo?date=20261001', { dateRange: ARGO_RANGE, productId: 'argo' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20261001');
    expect(resolvedCurrentDate).toBe('20261001');
    expect(router.state.historyAction).toBe('POP');
  });

  it('leaves a URL with no date without one', async () => {
    renderRange('/product/argo?region=Aust', { dateRange: ARGO_RANGE, productId: 'argo' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('none');
    expect(resolvedCurrentDate).toBe('20261130');
  });

  it("writes nothing while Argo's latest date is loading", async () => {
    renderRange('/product/argo?date=20261203', { dateRange: undefined, productId: 'argo' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20261203');
  });

  it("does not write the fallback end date when Argo's latest date is unknown", async () => {
    renderRange('/product/argo?date=20261204', {
      dateRange: { startDate: toDate('20100101'), endDate: toDate('20261203') },
      productId: 'argo',
      isDateRangeEndFallback: true,
    });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20261204');
    expect(resolvedCurrentDate).toBe('20261203');
  });

  it("does not write Argo's range to another product's URL while the product store catches up", async () => {
    renderRange('/product/six-day-sst/sst?region=SE&date=20261203', { dateRange: ARGO_RANGE, productId: 'argo' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20261203');
  });

  it('keeps a valid date on a product map', async () => {
    renderRange('/product/six-day-sst/sst?date=20261120', { dateRange: openRange(), productId: 'sixDaySst-sst' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20261120');
  });

  it("keeps today's date on a product map", async () => {
    renderRange('/product/six-day-sst/sst?date=20261204', { dateRange: openRange(), productId: 'sixDaySst-sst' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20261204');
  });

  it('keeps a date in another format, such as an hourly date carried to a product map', async () => {
    renderRange('/product/four-hour-sst/sst?date=2026120306', { dateRange: openRange(), productId: 'fourHourSst-sst' });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('2026120306');
  });

  it('writes a future date on a product map to the URL as today', async () => {
    renderRange('/product/six-day-sst/sst?date=20261210', { dateRange: openRange(), productId: 'sixDaySst-sst' });

    await waitFor(() => expect(getUrlDate()).toHaveTextContent('20261204'));
  });

  it('keeps a valid date on the FishSOOP finder', async () => {
    renderRange('/product/fish-soop/regional-profiles?date=20251001', {
      dateRange: openRange(FISHSOOP_FINDER_START_DATE),
      productId: 'fishSOOP-profiles',
    });

    await flushEffects();
    expect(getUrlDate()).toHaveTextContent('20251001');
  });
});
