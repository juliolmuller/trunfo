import { useCallback, useEffect, useRef, useState } from 'react';

import { needsSingleInstance } from '~/domain/permissions';
import { type Match } from '~/domain/types';

import { hasRealtimeDatabase } from '../firebase';
import { forgetPlace } from '../instanceId';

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
  /**
   * Whether it is taking over. It stays blocked until the server confirms it,
   * so the match is never in use in both places.
   */
  takingOver: boolean;
}

interface Block {
  key: string;
  takingOver: boolean;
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
  const [block, setBlock] = useState<Block | null>(null);
  const takeOverRef = useRef(false);
  const matchId = match?.id;
  const needed = !!match && needsSingleInstance(match, userId) && hasRealtimeDatabase;
  const key = needed ? `${matchId}/${userId}` : null;
  const blocked = key !== null && block?.key === key;
  const takingOver = blocked && block.takingOver;
  const waiting = blocked && !takingOver;

  useEffect(() => {
    if (key === null || !matchId || !userId) {
      return undefined;
    }

    if (waiting) {
      return () => forgetPlace(key);
    }

    const takeOver = takeOverRef.current;
    let left = false;
    let leave: (() => void) | undefined;
    const onUsable = (): void => {
      if (!left) {
        setBlock(null);
      }
    };
    const onError = (error: unknown): void => {
      console.warn('[instance] could not check where the match is open', error);
      onUsable();
    };

    takeOverRef.current = false;
    import('../instance')
      .then(({ claimMatch }) => {
        if (!left) {
          leave = claimMatch(matchId, userId, {
            onError,
            onTaken: () => setBlock({ key, takingOver: false }),
            onUsable,
            takeOver,
          });
        }
      })
      .catch(onError);

    return () => {
      left = true;
      leave?.();
    };
  }, [key, matchId, userId, waiting]);

  const takeOver = useCallback(() => {
    takeOverRef.current = true;
    setBlock((current) => current && { ...current, takingOver: true });
  }, []);

  return { blocked, takeOver, takingOver };
}
