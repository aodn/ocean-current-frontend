import { afterEach, expect, it, vi } from 'vitest';
import { CurrentMetersPlotPath, CurrentMetersSubProductsKey } from '@/constants/currentMeters';
import { getCurrentMetersPlotsList } from './currentMeters';
import { ec2ProxyClient } from './httpClient';

afterEach(() => {
  vi.restoreAllMocks();
});

it('preserves the request failure as the cause of the Current Meters plots error', async () => {
  const cause = new Error('Request failed');
  vi.spyOn(ec2ProxyClient, 'get').mockRejectedValueOnce(cause);
  vi.spyOn(console, 'error').mockImplementation(() => {});

  await expect(
    getCurrentMetersPlotsList(CurrentMetersSubProductsKey.SHELF, 'BMP070', CurrentMetersPlotPath.VELOCITY_VECTOR),
  ).rejects.toMatchObject({ message: 'Failed to fetch or parse the HTML content.', cause });
});
