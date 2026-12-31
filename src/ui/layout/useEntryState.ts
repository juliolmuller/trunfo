import {
  type RefCallback,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { useLocation } from 'react-router';

const entries = new Map<string, unknown>();

/**
 * State that comes back with the page when the person returns to it through the
 * history, such as the tab they had open, as `ScrollRestoration` does with the
 * scroll. Opening the page anew, or reloading it, starts from `initial`.
 */
export function useEntryState<T>(
  name: string,
  initial: T,
): [value: T, setValue: (next: T) => void] {
  const { key, pathname } = useLocation();
  const id = `${key}:${pathname}:${name}`;
  const [value, setValue] = useState(() => (entries.has(id) ? (entries.get(id) as T) : initial));

  const store = useCallback(
    (next: T) => {
      entries.set(id, next);
      setValue(next);
    },
    [id],
  );

  return [value, store];
}

/**
 * The same as `useEntryState`, for what changes without drawing the page again.
 */
export function useEntryRef<T>(name: string): RefObject<null | T> {
  const { key, pathname } = useLocation();
  const id = `${key}:${pathname}:${name}`;

  return useMemo(
    () => ({
      get current() {
        return (entries.get(id) as T | undefined) ?? null;
      },
      set current(value) {
        entries.set(id, value);
      },
    }),
    [id],
  );
}

/**
 * Goes back to where the page was scrolled when the person returns to it
 * through the history. For a page whose content comes after it opens, which
 * `ScrollRestoration` finds still too short: `ready` says when it is there. The
 * place is kept relative to `content`, so a notice that comes or goes above it
 * doesn't matter.
 */
export function useEntryScroll(content: RefObject<HTMLElement | null>, ready: boolean): void {
  const { key, pathname } = useLocation();
  const id = `${key}:${pathname}:scroll`;

  useLayoutEffect(() => {
    if (!ready) {
      return undefined;
    }

    const contentTop = (): number => content.current?.getBoundingClientRect().top ?? 0;
    const saved = entries.get(id);

    if (typeof saved === 'number') {
      window.scrollTo(0, window.scrollY + contentTop() - saved);
    }

    const save = (): void => {
      if (window.scrollY > 0) {
        entries.set(id, contentTop());
      } else {
        entries.delete(id);
      }
    };

    window.addEventListener('scroll', save, { passive: true });

    return () => window.removeEventListener('scroll', save);
  }, [content, id, ready]);
}

/**
 * The same as `useEntryScroll`, for a part of the page that scrolls by itself.
 * Goes on the element that scrolls, which must come with its content.
 */
export function useEntryScrollRef(name: string): RefCallback<HTMLElement> {
  const { key, pathname } = useLocation();
  const id = `${key}:${pathname}:${name}`;

  return useCallback(
    (element) => {
      if (!element) {
        return undefined;
      }

      const saved = entries.get(id);

      if (typeof saved === 'number') {
        element.scrollTop = saved;
      }

      const save = (): void => {
        entries.set(id, element.scrollTop);
      };

      element.addEventListener('scroll', save, { passive: true });

      return () => element.removeEventListener('scroll', save);
    },
    [id],
  );
}
