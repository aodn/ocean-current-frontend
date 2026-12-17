import '@/configs/dayjs';
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { createTestQueryClient } from '@/configs/query';
import {
  fetchImageListByProductIdAndRegion,
  fetchRegionLatestDatesByProductId,
  fetchTidalCurrentsMonthPlotsByPoint,
} from '@/services/imageList';
import { DateFormat } from '@/types/date';
import { setRegionCode } from '@/stores/product-store/productStore';
import useDateList from './useDateList';

vi.mock('@/services/imageList');

const listOf = (...names: string[]) => [
  {
    path: '/tides/monthplots',
    productId: 'tidalCurrents-monthplots',
    region: '',
    files: names.map((name) => ({ name })),
  },
];

const renderStation = (point: string) => {
  const client = createTestQueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/product/tidal-currents/speed?region=Bass&point=${point}&date=202604`]}>
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  );
  return renderHook(() => useDateList({ productId: 'tidalCurrents-spd' }), { wrapper });
};

describe('useDateList — Tidal Currents station', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setRegionCode('Bass');
  });

  it('keeps only the complete station ID followed by a valid month, sorted and without duplicates', async () => {
    vi.mocked(fetchTidalCurrentsMonthPlotsByPoint).mockResolvedValue([
      ...listOf(
        'NTC_Stanley_202603.gif',
        'NTC_Stanley_island_202605.gif',
        'X_NTC_Stanley_202606.gif',
        'ntc_stanley_202607.gif',
        'NTC_Stanley_202601.gif',
        'NTC_Stanley_202613.gif',
        'NTC_Stanley_202600.gif',
        'NTC_Stanley_20260.gif',
        'NTC_Stanley_20260801.gif',
        'NTC_Stanley_202609.png',
        'NTC_Stanley_202610.gif.bak',
        'NTC_Stanley_.gif',
      ),
      ...listOf('NTC_Stanley_202602.gif', 'NTC_Stanley_202603.gif'),
    ]);

    const { result } = renderStation('NTC_Stanley');

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.dateList).toEqual([{ date: '202601' }, { date: '202602' }, { date: '202603' }]);
  });

  it('treats regex characters in the station ID literally', async () => {
    vi.mocked(fetchTidalCurrentsMonthPlotsByPoint).mockResolvedValue(
      listOf('A.B_202601.gif', 'AxB_202602.gif', 'A.B_C_202603.gif'),
    );

    const { result } = renderStation('A.B');

    await waitFor(() => expect(result.current.dateList).toEqual([{ date: '202601' }]));
  });

  it('does not request the map list to resolve a station', async () => {
    vi.mocked(fetchTidalCurrentsMonthPlotsByPoint).mockResolvedValue(listOf('UTas_ARENA_CW1_202603.gif'));

    const { result } = renderStation('UTas_ARENA_CW1');

    await waitFor(() => expect(result.current.dateList).toEqual([{ date: '202603' }]));
    expect(fetchTidalCurrentsMonthPlotsByPoint).toHaveBeenCalledWith('UTas_ARENA_CW1');
    expect(fetchImageListByProductIdAndRegion).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty response', []],
    ['only other stations', listOf('NTC_Stanley_island_202605.gif')],
  ])('returns no dates for %s', async (_, response) => {
    vi.mocked(fetchTidalCurrentsMonthPlotsByPoint).mockResolvedValue(response);

    const { result } = renderStation('NTC_Stanley');

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.dateList).toEqual([]);
  });

  it('returns no dates when the request fails', async () => {
    vi.mocked(fetchTidalCurrentsMonthPlotsByPoint).mockRejectedValue(new Error('500'));

    const { result } = renderStation('NTC_Stanley');

    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.dateList).toEqual([]);
  });
});

describe('useDateList — Argo date range', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const renderArgoRange = () => {
    const client = createTestQueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/product/argo?date=20261203']}>{children}</MemoryRouter>
      </QueryClientProvider>
    );
    return renderHook(() => useDateList({ productId: 'argo', mode: 'range' }), { wrapper });
  };

  it("ends the range on Argo's latest date and does not mark it as a fallback", async () => {
    vi.mocked(fetchRegionLatestDatesByProductId).mockResolvedValue({
      productId: 'argo',
      regionLatestDates: [{ region: '', latestDate: '20261130', path: '' }],
    });

    const { result } = renderArgoRange();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(dayjs(result.current.dateRange?.endDate).format(DateFormat.DAY)).toBe('20261130');
    expect(result.current.isDateRangeEndFallback).toBe(false);
  });

  it("marks the range end as a fallback when Argo's latest date fails to load", async () => {
    vi.mocked(fetchRegionLatestDatesByProductId).mockRejectedValue(new Error('500'));

    const { result } = renderArgoRange();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchRegionLatestDatesByProductId).toHaveBeenCalledWith('argo');
    expect(result.current.isDateRangeEndFallback).toBe(true);
  });
});

describe('useDateList — region', () => {
  const fourHourList = (region: string, ...hours: string[]) => [
    {
      path: `/SST_4hr/SST_Filled/${region}`,
      productId: 'fourHourSst-sstFilled',
      region,
      files: hours.map((hour) => ({ name: `20251201${hour}.gif` })),
    },
  ];

  const renderAt = (
    url: string,
    productId: 'fourHourSst-sstFilled' | 'tidalCurrents-spd',
    client = createTestQueryClient(),
  ) => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
      </QueryClientProvider>
    );
    return renderHook(() => useDateList({ productId }), { wrapper });
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(fetchImageListByProductIdAndRegion).mockImplementation(async (_, region) =>
      region === 'Ningaloo' ? fourHourList('Ningaloo', '00', '04', '08') : fourHourList('Brisbane', '02', '06', '10'),
    );
  });

  describe('Filled SST index gaps', () => {
    const product = 'fourHourSst-sstFilled';
    const key = ['dateList', product, 'Dongara'];
    const indexed = ['2026022808', '2026030316'];
    const requested = '2026030100';

    const renderGap = (date = requested) => {
      const client = createTestQueryClient();
      const files = indexed.map((time) => ({ name: time + '.gif' }));
      client.setQueryData(key, [{ ...fourHourList('Dongara')[0], files }]);
      const image = document.createElement('img');
      const ImageMock = vi.fn(function () {
        return image;
      });
      vi.stubGlobal('Image', ImageMock);
      const { result } = renderAt('/product/four-hour-sst/sst-filled?region=Dongara&date=' + date, product, client);
      return { client, image, ImageMock, result };
    };

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });

    it('waits for the map and inserts the verified hour into the correct region in date order', async () => {
      setRegionCode('Brisbane');
      const { client, image, result } = renderGap();
      expect(result.current.isLoading).toBe(true);
      expect(image.src).toContain('/SST_4hr/SST_Filled/Dongara/2026030100.gif');
      image.dispatchEvent(new Event('load'));
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      const dates = ['2026022808', requested, '2026030316'];
      expect(result.current.dateList.map((item) => item.date)).toEqual(dates);
      expect(client.getQueryData(key)).toMatchObject([{ files: dates.map((date) => ({ name: date + '.gif' })) }]);
      expect(client.getQueryData(['dateList', product, 'Brisbane'])).toBeUndefined();
    });

    it('leaves the index unchanged on an image error', async () => {
      const { image, result } = renderGap();
      image.dispatchEvent(new Event('error'));
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.dateList.map((item) => item.date)).toEqual(indexed);
    });

    it('falls back after five seconds and ignores a late load', async () => {
      vi.useFakeTimers();
      const { image, result } = renderGap();
      await act(() => vi.advanceTimersByTimeAsync(4999));
      expect(result.current.isLoading).toBe(true);
      await act(() => vi.advanceTimersByTimeAsync(10));
      expect(result.current.isLoading).toBe(false);
      expect(image.onload).toBeNull();
      expect(image.onerror).toBeNull();
      expect(result.current.dateList.map((item) => item.date)).toEqual(indexed);
    });

    it.each(['20260301', '2026022806', '2026030316'])('skips the image check for %s', (date) => {
      const { ImageMock, result } = renderGap(date);
      expect(result.current.isLoading).toBe(false);
      expect(ImageMock).not.toHaveBeenCalled();
    });
  });

  it("uses the URL's region before the store catches up", async () => {
    setRegionCode('Brisbane');

    const { result } = renderAt(
      '/product/four-hour-sst/sst-filled?region=Ningaloo&date=2025120106',
      'fourHourSst-sstFilled',
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchImageListByProductIdAndRegion).toHaveBeenCalledWith('fourHourSst-sstFilled', 'Ningaloo');
    expect(fetchImageListByProductIdAndRegion).not.toHaveBeenCalledWith('fourHourSst-sstFilled', 'Brisbane');
    expect(result.current.dateList).toEqual([{ date: '2025120100' }, { date: '2025120104' }, { date: '2025120108' }]);
  });

  it("falls back to the store's region when the URL has no known region", async () => {
    setRegionCode('Brisbane');

    const { result } = renderAt(
      '/product/four-hour-sst/sst-filled?region=Unknown&date=2025120106',
      'fourHourSst-sstFilled',
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchImageListByProductIdAndRegion).toHaveBeenCalledWith('fourHourSst-sstFilled', 'Brisbane');
  });

  it("uses a Tidal Currents map's region code from the URL as it is", async () => {
    setRegionCode('Au');

    renderAt('/product/tidal-currents/speed?region=Aust', 'tidalCurrents-spd');

    await waitFor(() => expect(fetchImageListByProductIdAndRegion).toHaveBeenCalledWith('tidalCurrents-spd', 'Aust'));
  });
});
