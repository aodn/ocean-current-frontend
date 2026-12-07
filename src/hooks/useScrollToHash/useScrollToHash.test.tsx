import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useScrollToHash } from './useScrollToHash';

let triggerResize: () => void;
const disconnect = vi.fn();

class MockResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    triggerResize = () => callback([], this as unknown as ResizeObserver);
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = disconnect;
}

const scrollIntoView = vi.fn();

const NewsPage = () => {
  useScrollToHash();
  return (
    <>
      <h3 id="first">First</h3>
      <h3 id="second">Second</h3>
    </>
  );
};

const renderAt = (url: string) => {
  const router = createMemoryRouter([{ path: '/news', element: <NewsPage /> }], { initialEntries: [url] });
  return { router, ...render(<RouterProvider router={router} />) };
};

const scrolledElementIds = () => scrollIntoView.mock.contexts.map((element) => (element as HTMLElement).id);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('scrolls the element named by the hash into view', () => {
  renderAt('/news#second');

  expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth' });
  expect(scrolledElementIds()).toEqual(['second']);
});

it('does not scroll when the URL has no hash', () => {
  renderAt('/news');

  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('does not fail when no element matches the hash', () => {
  renderAt('/news#missing');

  expect(scrollIntoView).not.toHaveBeenCalled();
});

it('scrolls again once a burst of layout changes ends', () => {
  renderAt('/news#second');

  triggerResize();
  triggerResize();
  triggerResize();
  act(() => vi.advanceTimersByTime(99));
  expect(scrollIntoView).toHaveBeenCalledTimes(1);

  act(() => vi.advanceTimersByTime(1));
  expect(scrolledElementIds()).toEqual(['second', 'second']);
});

it('stops following layout changes after 10 seconds', () => {
  renderAt('/news#second');

  act(() => vi.advanceTimersByTime(10_000));

  expect(disconnect).toHaveBeenCalled();
});

it('stops following layout changes on unmount', () => {
  const { unmount } = renderAt('/news#second');

  triggerResize();
  unmount();
  act(() => vi.advanceTimersByTime(1_000));

  expect(disconnect).toHaveBeenCalled();
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
});

it('scrolls to the new element when the hash changes', async () => {
  const { router } = renderAt('/news#first');

  await act(() => router.navigate('/news#second'));

  expect(scrolledElementIds()).toEqual(['first', 'second']);
});
