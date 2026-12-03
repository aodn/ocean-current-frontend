import apiClient from './httpClient';
import { fetchCurrentMetersCalendarList } from './imageList';

afterEach(() => vi.restoreAllMocks());

it('fetches the calendar image list by API product id', async () => {
  const data = [{ path: '/timeseries/ANMN_P54', productId: 'currentMetersCalendar-54', files: [] }];
  const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data });

  expect(await fetchCurrentMetersCalendarList('currentMetersCalendar-54')).toEqual(data);
  expect(get).toHaveBeenCalledWith('/metadata/image-list/currentMetersCalendar-54');
});
