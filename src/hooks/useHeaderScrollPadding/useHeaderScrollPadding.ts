import { useLayoutEffect, type RefObject } from 'react';

const SCROLL_PADDING_VAR = '--scroll-padding-top';

/**
 * Keeps `--scroll-padding-top` (read by `html { scroll-padding-top }`) equal to the sticky
 * header's height. Anything the browser scrolls into view then lands below the header
 * instead of behind it: hash links, re-entering the same URL, and `scrollIntoView`.
 */
export function useHeaderScrollPadding(headerRef: RefObject<HTMLElement | null>) {
  // A layout effect runs before any page's effects, so the padding is set before they scroll to a hash.
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const root = document.documentElement;
    const update = () => root.style.setProperty(SCROLL_PADDING_VAR, `${header.offsetHeight}px`);

    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);

    return () => {
      observer.disconnect();
      root.style.removeProperty(SCROLL_PADDING_VAR);
    };
  }, [headerRef]);
}
