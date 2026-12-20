import { useCallback, useState } from 'react';

type Preference = boolean | number;

/**
 * A choice kept on this device only, in `localStorage`, such as showing the
 * players who left or how wide a side panel is. Falls back to `initial` when
 * storage is unavailable or holds a value of another kind.
 */
export function useDevicePreference(
  key: string,
  initial: boolean,
): [value: boolean, setValue: (value: boolean) => void];
export function useDevicePreference(
  key: string,
  initial: number,
): [value: number, setValue: (value: number) => void];
export function useDevicePreference<T extends Preference>(
  key: string,
  initial: T,
): [value: T, setValue: (value: T) => void] {
  const [stored, setStored] = useState(() => read(key, initial));

  const setValue = useCallback(
    (next: T) => {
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

function read<T extends Preference>(key: string, initial: T): T {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    const sameKind =
      typeof stored === typeof initial && (typeof stored !== 'number' || Number.isFinite(stored));

    return sameKind ? (stored as T) : initial;
  } catch {
    return initial;
  }
}
