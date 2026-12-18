import { useCallback, useState } from 'react';

/**
 * A yes/no choice kept on this device only, in `localStorage`, such as showing
 * the players who left. Falls back to `initial` when storage is unavailable or
 * holds something else.
 */
export function useDevicePreference(
  key: string,
  initial: boolean,
): [value: boolean, setValue: (value: boolean) => void] {
  const [stored, setStored] = useState(() => read(key, initial));

  const setValue = useCallback(
    (next: boolean) => {
      setStored(next);

      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage is full or blocked: the choice still holds until reload.
      }
    },
    [key],
  );

  return [stored, setValue];
}

function read(key: string, initial: boolean): boolean {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');

    return typeof stored === 'boolean' ? stored : initial;
  } catch {
    return initial;
  }
}
