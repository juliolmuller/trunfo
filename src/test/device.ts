import { vi } from 'vitest';

/**
 * What Safari on an iPhone calls itself.
 */
export const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

const realMatchMedia = window.matchMedia;

/**
 * Sets the size of the device's screen, and of the page with it. Undo it with
 * `resetScreen`.
 */
export function setScreen(width: number, height: number): void {
  vi.spyOn(window.screen, 'width', 'get').mockReturnValue(width);
  vi.spyOn(window.screen, 'height', 'get').mockReturnValue(height);
  window.matchMedia = (query) =>
    Object.defineProperty(realMatchMedia(query), 'matches', {
      value: query.includes('orientation: portrait') && height >= width,
    });
}

export function resetScreen(): void {
  window.matchMedia = realMatchMedia;
}
