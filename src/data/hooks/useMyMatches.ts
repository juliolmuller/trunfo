import { useEffect, useState } from 'react';

import { type Match } from '~/domain/types';

import { subscribeMyMatches } from '../matches';

export interface MyMatchesState {
  error: Error | null;
  matches: Match[] | undefined;
}

interface StoredState extends MyMatchesState {
  userId: null | string;
}

const EMPTY: MyMatchesState = { matches: undefined, error: null };

/**
 * The signed-in user's matches, live. The state is tied to the user it was read
 * for and cleared when its subscription ends, so a change of user, or signing
 * out and back in, never shows matches or an error from an earlier session.
 */
export function useMyMatches(userId: null | string | undefined): MyMatchesState {
  const [state, setState] = useState<StoredState>({ ...EMPTY, userId: null });

  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    const unsubscribe = subscribeMyMatches(
      userId,
      (matches) => setState({ matches, error: null, userId }),
      (error) =>
        setState((current) =>
          current.userId === userId ? { ...current, error } : { matches: undefined, error, userId },
        ),
    );

    return () => {
      unsubscribe();
      setState({ ...EMPTY, userId: null });
    };
  }, [userId]);

  if (!userId || state.userId !== userId) {
    return EMPTY;
  }

  return { matches: state.matches, error: state.error };
}
