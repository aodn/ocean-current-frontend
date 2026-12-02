import { useEffect } from 'react';
import { useLocation } from 'react-router';

// How long to keep correcting the scroll position while images load and the layout shifts.
const SETTLE_TIMEOUT_MS = 10_000;
// Waits for a burst of layout changes to end, so repeated smooth scrolls don't interrupt each other.
const RESCROLL_DEBOUNCE_MS = 100;

/**
 * Scrolls to the element named by the URL hash after an in-app navigation, and keeps it in
 * place while the page's images load.
 *
 * The offset for the sticky header comes from `html { scroll-padding-top }` (see
 * `useHeaderScrollPadding`). That also covers the cases where the browser scrolls to the hash
 * by itself, such as clicking the link of the current hash or re-entering the same URL.
 */
export function useScrollToHash() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;

    const scrollToTarget = () => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    };

    scrollToTarget();

    // Images above the target push it down as they load, so scroll again once the layout settles.
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(scrollToTarget, RESCROLL_DEBOUNCE_MS);
    });
    observer.observe(document.body);
    const stopTimer = setTimeout(() => observer.disconnect(), SETTLE_TIMEOUT_MS);

    return () => {
      observer.disconnect();
      clearTimeout(stopTimer);
      clearTimeout(debounceTimer);
    };
  }, [hash]);
}
