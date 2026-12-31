import { type RefObject, useEffect } from 'react';

/**
 * Calls `onReach` when the person scrolls the page until `target` is on screen.
 * It takes a scroll: a target that is on screen from the start doesn't count.
 */
export function useScrolledTo(
  target: RefObject<HTMLElement | null>,
  enabled: boolean,
  onReach: () => void,
): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const check = (): void => {
      if (target.current && target.current.getBoundingClientRect().top < window.innerHeight) {
        onReach();
      }
    };

    window.addEventListener('scroll', check, { passive: true });

    return () => window.removeEventListener('scroll', check);
  }, [enabled, onReach, target]);
}
