import { useEffect, useState } from 'react';

import { type Match } from '~/domain/types';

import { subscribeMatchesToFollow, subscribeMyMatches, subscribeOfferedMatches } from '../matches';

export interface MyMatchesState {
  error: Error | null;
  matches: Match[] | undefined;
}

interface StoredState extends MyMatchesState {
  userId: null | string;
}

const EMPTY: MyMatchesState = { matches: undefined, error: null };

type Subscribe = typeof subscribeMyMatches;

/**
 * The signed-in user's matches, live. The state is tied to the user it was read
 * for and cleared when its subscription ends, so a change of user, or signing
 * out and back in, never shows matches or an error from an earlier session.
 */
export function useMyMatches(userId: null | string | undefined): MyMatchesState {
  return useUserMatches(userId, subscribeMyMatches);
}

/**
 * The matches offered to the signed-in user, pending their answer, live.
 */
export function useOfferedMatches(userId: null | string | undefined): MyMatchesState {
  return useUserMatches(userId, subscribeOfferedMatches);
}

/**
 * The matches in progress the signed-in user can follow besides their own,
 * live.
 */
export function useMatchesToFollow(userId: null | string | undefined): MyMatchesState {
  return useUserMatches(userId, subscribeMatchesToFollow);
}

/**
 * How long to wait before listening again after a listener fails: it doubles
 * with each failure in a row, up to the cap, and starts over once a read
 * works.
 */
export const RETRY_FIRST_MS = 2_000;
export const RETRY_MAX_MS = 60_000;

/**
 * A failed Firestore listener stops for good, so the hook listens again after a
 * pause. Until a read works again, it keeps what it last had, with the error.
 */
function useUserMatches(userId: null | string | undefined, subscribe: Subscribe): MyMatchesState {
  const [state, setState] = useState<StoredState>({ ...EMPTY, userId: null });

  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    let stop: (() => void) | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const listen = (): void => {
      stop = subscribe(
        userId,
        (matches) => {
          failures = 0;
          setState({ matches, error: null, userId });
        },
        (error) => {
          setState((current) =>
            current.userId === userId
              ? { ...current, error }
              : { matches: undefined, error, userId },
          );
          stop?.();
          stop = null;
          retry = setTimeout(listen, Math.min(RETRY_FIRST_MS * 2 ** failures, RETRY_MAX_MS));
          failures += 1;
        },
      );
    };

    listen();

    return () => {
      clearTimeout(retry);
      stop?.();
      setState({ ...EMPTY, userId: null });
    };
  }, [userId, subscribe]);

  if (!userId || state.userId !== userId) {
    return EMPTY;
  }

  return { matches: state.matches, error: state.error };
}
