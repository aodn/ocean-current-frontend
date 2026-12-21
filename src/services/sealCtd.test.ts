import { afterEach, expect, it, vi } from 'vitest';
import { ec2ProxyClient } from './httpClient';
import { getSealCtdGraphTags, getSealCtdMapTags } from './sealCtd';

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([
  { kind: 'graph', fetchTags: () => getSealCtdGraphTags('timeseries/sample.gif') },
  { kind: 'map', fetchTags: () => getSealCtdMapTags('GAB-Seal', '20261221') },
])('preserves the request failure as the cause of the SealCTD $kind error', async ({ kind, fetchTags }) => {
  const cause = new Error('Request failed');
  vi.spyOn(ec2ProxyClient, 'get').mockRejectedValueOnce(cause);
  vi.spyOn(console, 'error').mockImplementation(() => {});

  await expect(fetchTags()).rejects.toMatchObject({
    message: `Unable to fetch SealCTD ${kind} image TAG file.`,
    cause,
  });
});
