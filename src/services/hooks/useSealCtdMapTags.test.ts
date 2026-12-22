import { renderHook, waitFor } from '@testing-library/react';
import dayjs from 'dayjs';
import { getSealCtdMapTags } from '@/services/sealCtd';
import { createQueryWrapper } from '@/test/queryClientUtils';
import useSealCtdMapTags from './useSealCtdMapTags';

vi.mock('@/services/sealCtd', () => ({ getSealCtdMapTags: vi.fn() }));

it('caches both marker types per local day and clears them for an empty day', async () => {
  const fetchTags = vi.mocked(getSealCtdMapTags);
  fetchTags
    .mockResolvedValueOnce('SealCTD 0.49684 0.61899 Q9901578\nArgo 0.67508 0.14432 1901831 235 aoml R1901831_235.nc')
    .mockResolvedValueOnce(undefined);
  const { result, rerender } = renderHook((date: string) => useSealCtdMapTags('POLAR', dayjs(date)), {
    initialProps: '2022-02-25T00:30',
    wrapper: createQueryWrapper(),
  });
  await waitFor(() =>
    expect(result.current.data).toMatchObject({
      sealTags: [{ name: 'Q9901578' }],
      argoTags: [{ wmoId: 1901831, cycle: 235 }],
    }),
  );
  expect(fetchTags).toHaveBeenCalledWith('POLAR', '20220225');
  const firstDay = result.current.data;

  rerender('2022-02-26');
  await waitFor(() => expect(result.current.data).toEqual({ sealTags: [], argoTags: [] }));
  rerender('2022-02-25T23:30');
  expect(result.current.data).toEqual(firstDay);
  expect(fetchTags).toHaveBeenCalledTimes(2);
});
