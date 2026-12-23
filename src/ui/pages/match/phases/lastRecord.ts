import { type RefObject, useState } from 'react';

import { useKeyTarget } from '../../../keyboard/KeyboardProvider';

export type OnRecord = (playerId: string, value: number) => void;

interface OwnRecord {
  playerId: string;
  value: number;
}

/**
 * Remembers the values the owner recorded in this phase, so Backspace, with
 * nothing typed or selected, opens the last one for correction. A value that is
 * no longer the player's, because it was cleared or someone else changed it, is
 * skipped for the one before it.
 */
export function useLastRecord({
  canCorrect,
  element,
  registeredFor,
}: {
  canCorrect: boolean;
  element: RefObject<HTMLElement | null>;
  /**
   * The value registered for a player, if any.
   */
  registeredFor: (playerId: string) => null | number;
}): {
  correctingId: null | string;
  /**
   * Notes a value once it is saved.
   */
  onRecord: OnRecord;
  stop: () => void;
} {
  const [recorded, setRecorded] = useState<readonly OwnRecord[]>([]);
  const [correctingId, setCorrectingId] = useState<null | string>(null);

  useKeyTarget(element, 'page', (event) => {
    const last = recorded.findLast(({ playerId, value }) => registeredFor(playerId) === value);

    // A Backspace held down to erase a number doesn't go on to open the window.
    if (event.key !== 'Backspace' || event.repeat || !canCorrect || !last) {
      return false;
    }

    setCorrectingId(last.playerId);

    return true;
  });

  return {
    correctingId,
    onRecord: (playerId, value) => {
      setRecorded((current) => [
        ...current.filter((record) => record.playerId !== playerId),
        { playerId, value },
      ]);
    },
    stop: () => setCorrectingId(null),
  };
}
