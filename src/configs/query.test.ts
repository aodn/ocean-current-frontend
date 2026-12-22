import { AxiosError, AxiosResponse } from 'axios';
import { defaultQueryClientConfig } from './query';

const { retry } = defaultQueryClientConfig.defaultOptions.queries;
const requestError = (status: number) =>
  new AxiosError('Request failed', undefined, undefined, undefined, { status } as AxiosResponse);

it.each([
  { name: 'a 404', error: requestError(404), expected: false },
  { name: 'a wrapped 404', error: new Error('Unable to fetch', { cause: requestError(404) }), expected: false },
  { name: 'a wrapped 500', error: new Error('Unable to fetch', { cause: requestError(500) }), expected: true },
  { name: 'an unrelated error', error: new Error('Unexpected'), expected: true },
])('returns $expected when deciding whether to retry $name', ({ error, expected }) => {
  expect(retry(0, error)).toBe(expected);
});

it('stops after three retries', () => {
  expect(retry(3, requestError(500))).toBe(false);
});
