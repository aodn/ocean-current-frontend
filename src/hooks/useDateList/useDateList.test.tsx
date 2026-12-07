import '@/configs/dayjs';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '@/configs/query';
import { fetchImageListByProductIdAndRegion, fetchTidalCurrentsMonthPlotsByPoint } from '@/services/imageList';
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
