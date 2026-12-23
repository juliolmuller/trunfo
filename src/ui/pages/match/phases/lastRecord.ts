import { type RefObject, useState } from 'react';

import { useKeyTarget } from '../../../keyboard/KeyboardProvider';

/**
 * Remembers whose values the owner recorded in this phase, so Backspace, with
 * nothing typed or selected, opens the last one for correction. A value cleared
 * since, or that failed to save, is skipped for the one before it.
 */
export function useLastRecord({
  canCorrect,
  element,
  isRegistered,
}: {
  canCorrect: boolean;
  element: RefObject<HTMLElement | null>;
  isRegistered: (playerId: string) => boolean;
}): {
  correctingId: null | string;
  onRecord: (playerId: string) => void;
  stop: () => void;
} {
  const [recorded, setRecorded] = useState<readonly string[]>([]);
  const [correctingId, setCorrectingId] = useState<null | string>(null);

  useKeyTarget(element, 'page', (event) => {
    const last = recorded.findLast(isRegistered);

    // A Backspace held down to erase a number doesn't go on to open the window.
    if (event.key !== 'Backspace' || event.repeat || !canCorrect || !last) {
      return false;
    }

    setCorrectingId(last);

    return true;
  });

  return {
    correctingId,
    onRecord: (playerId) => {
      setRecorded((current) => [...current.filter((id) => id !== playerId), playerId]);
    },
    stop: () => setCorrectingId(null),
  };
}
