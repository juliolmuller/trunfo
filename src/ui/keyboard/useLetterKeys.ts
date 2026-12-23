import { type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';

import { isCombination, useKeyboard, useKeyTarget } from './KeyboardProvider';

/**
 * Runs an action for each letter, while `element` is on the screen and in
 * reach. An action left out for now is `undefined`, and its letter does
 * nothing.
 *
 * An open menu keeps the keys for itself, so the menu that shows these letters
 * takes the returned handler as its `onKeyDownCapture`.
 */
export function useLetterKeys(
  element: RefObject<HTMLElement | null>,
  letters: Record<string, (() => void) | undefined>,
): (event: ReactKeyboardEvent) => void {
  const { enabled } = useKeyboard();

  const press = ({ key, repeat }: { key: string; repeat: boolean }): boolean => {
    const letter = key.toUpperCase();
    const run = Object.hasOwn(letters, letter) ? letters[letter] : undefined;

    if (!run) {
      return false;
    }

    // Holding the key down counts once.
    if (!repeat) {
      run();
    }

    return true;
  };

  useKeyTarget(element, 'page', press);

  return (event) => {
    if (enabled && !isCombination(event) && press(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
}
