import { useCallback, useEffect, useRef, useState } from 'react';

import { needsSingleInstance } from '~/domain/permissions';
import { type Match } from '~/domain/types';

import { hasRealtimeDatabase } from '../firebase';

export interface SingleInstance {
  /**
   * Whether the user has the match open somewhere else, so this instance must
   * not be used.
   */
  blocked: boolean;
  /**
   * Uses the match here, and blocks it wherever else it is open.
   */
  takeOver: () => void;
}

/**
 * Keeps the owner and the players of a match to one instance of the app at a
 * time, while the component is mounted. Once blocked, it stays so until the
 * user takes over: it never takes the match back by itself. When it can't be
 * known, such as offline, nothing is blocked.
 */
export function useSingleInstance(
  match: Match | null | undefined,
  userId: null | string | undefined,
): SingleInstance {
  const [blockedKey, setBlockedKey] = useState<null | string>(null);
  const takingOverRef = useRef(false);
  const matchId = match?.id;
  const needed = !!match && needsSingleInstance(match, userId) && hasRealtimeDatabase;
  const key = needed ? `${matchId}/${userId}` : null;
  const blocked = key !== null && blockedKey === key;

  useEffect(() => {
    if (key === null || !matchId || !userId || blocked) {
      return undefined;
    }

    const takeOver = takingOverRef.current;
    let left = false;
    let leave: (() => void) | undefined;
    const onError = (error: unknown): void => {
      console.warn('[instance] could not check where the match is open', error);
    };

    takingOverRef.current = false;
    import('../instance')
      .then(({ claimMatch }) => {
        if (!left) {
          leave = claimMatch(matchId, userId, {
            onError,
            onTaken: () => setBlockedKey(key),
            takeOver,
          });
        }
      })
      .catch(onError);

    return () => {
      left = true;
      leave?.();
    };
  }, [blocked, key, matchId, userId]);

  const takeOver = useCallback(() => {
    takingOverRef.current = true;
    setBlockedKey(null);
  }, []);

  return { blocked, takeOver };
}
