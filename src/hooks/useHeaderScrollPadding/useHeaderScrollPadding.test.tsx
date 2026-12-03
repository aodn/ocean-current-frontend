import { useRef } from 'react';
import { render } from '@testing-library/react';
import { useHeaderScrollPadding } from './useHeaderScrollPadding';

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

const Layout = () => {
  const headerRef = useRef<HTMLDivElement>(null);
  useHeaderScrollPadding(headerRef);
  return <div ref={headerRef}>Header</div>;
};

const scrollPadding = () => document.documentElement.style.getPropertyValue('--scroll-padding-top');

let headerHeight: number;

beforeEach(() => {
  headerHeight = 124;
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => headerHeight);
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('sets the scroll padding to the header height', () => {
  render(<Layout />);

  expect(scrollPadding()).toBe('124px');
});

it('updates the scroll padding when the header resizes', () => {
  render(<Layout />);

  headerHeight = 80;
  triggerResize();

  expect(scrollPadding()).toBe('80px');
});

it('removes the scroll padding and stops observing on unmount', () => {
  const { unmount } = render(<Layout />);

  unmount();

  expect(scrollPadding()).toBe('');
  expect(disconnect).toHaveBeenCalled();
});
