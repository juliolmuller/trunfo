import { useCallback, useSyncExternalStore } from 'react';

import { type Live, type LiveSource, NOTHING } from '../live';

/**
 * Follows `key` in a source while the component is mounted. What the source
 * already knows is there from the first render. Without a key, it follows
 * nothing.
 */
export function useLive<T>(source: LiveSource<T>, key: null | string | undefined): Live<T> {
  const subscribe = useCallback(
    (onChange: () => void) => (key ? source.follow(key, onChange) : () => undefined),
    [key, source],
  );

  return useSyncExternalStore(subscribe, () => (key ? source.read(key) : NOTHING));
}
