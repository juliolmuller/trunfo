import { useEffect, useState } from 'react';

import { type Match } from '~/domain/types';

import { subscribeMyMatches } from '../matches';

export interface MyMatchesState {
  error: Error | null;
  matches: Match[] | undefined;
}

export function useMyMatches(userId: null | string | undefined): MyMatchesState {
  const [state, setState] = useState<MyMatchesState>({ matches: undefined, error: null });

  useEffect(() => {
    if (!userId) {
      setState({ matches: undefined, error: null });

      return undefined;
    }

    return subscribeMyMatches(
      userId,
      (matches) => setState({ matches, error: null }),
      (error) => setState((current) => ({ ...current, error })),
    );
  }, [userId]);

  return state;
}
