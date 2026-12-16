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
 * for, so a change of user never shows the previous user's matches or error.
 */
export function useMyMatches(userId: null | string | undefined): MyMatchesState {
  const [state, setState] = useState<StoredState>({ ...EMPTY, userId: null });

  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    return subscribeMyMatches(
      userId,
      (matches) => setState({ matches, error: null, userId }),
      (error) =>
        setState((current) =>
          current.userId === userId ? { ...current, error } : { matches: undefined, error, userId },
        ),
    );
  }, [userId]);

  if (!userId || state.userId !== userId) {
    return EMPTY;
  }

  return { matches: state.matches, error: state.error };
}
