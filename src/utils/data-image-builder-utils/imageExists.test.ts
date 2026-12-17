import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { imageExists } from './imageExists';

describe('imageExists', () => {
  let image: HTMLImageElement;

  beforeEach(() => {
    vi.useFakeTimers();
    image = document.createElement('img');
    vi.stubGlobal(
      'Image',
      class {
        constructor() {
          return image;
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it.each(['load', 'error'])('cleans up the timer and listeners on %s', async (event) => {
    const result = imageExists('/map.gif', 5000);
    image.dispatchEvent(new Event(event));
    await expect(result).resolves.toBe(event === 'load');
    expect(vi.getTimerCount()).toBe(0);
    expect(image.onload).toBeNull();
    expect(image.onerror).toBeNull();
  });

  it('removes the image source and ignores late events after the deadline', async () => {
    const result = imageExists('/map.gif', 5000);
    vi.advanceTimersByTime(4999);
    expect(image.getAttribute('src')).toBe('/map.gif');
    vi.advanceTimersByTime(1);
    expect(image.hasAttribute('src')).toBe(false);
    expect(image.onload).toBeNull();
    expect(image.onerror).toBeNull();
    image.dispatchEvent(new Event('load'));
    await expect(result).resolves.toBe(false);
  });

  it('allows slow images to finish when no timeout was requested', async () => {
    const result = imageExists('/map.gif');
    vi.advanceTimersByTime(60000);
    image.dispatchEvent(new Event('load'));
    await expect(result).resolves.toBe(true);
  });
});
