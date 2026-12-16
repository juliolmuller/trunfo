import { useEffect, useState } from 'react';

import { type Hand, type Match } from '~/domain/types';

import { subscribeHands, subscribeMatch } from '../matches';

export interface MatchState {
  error: Error | null;
  hands: Hand[];
  /**
   * `undefined` while loading, `null` when the match does not exist.
   */
  match: Match | null | undefined;
  /**
   * True while showing the device's cached copy, not yet confirmed by the
   * server.
   */
  stale: boolean;
}

/**
 * Subscribes to a match and its hands, live, until the component unmounts.
 */
export function useMatch(matchId: string | undefined): MatchState {
  const [state, setState] = useState<MatchState>({
    match: undefined,
    hands: [],
    stale: false,
    error: null,
  });

  useEffect(() => {
    if (!matchId) {
      return undefined;
    }

    setState({ match: undefined, hands: [], stale: false, error: null });

    const onError = (error: Error): void => setState((current) => ({ ...current, error }));
    const stopMatch = subscribeMatch(
      matchId,
      ({ data, fromCache }) =>
        setState((current) => ({ ...current, match: data, stale: fromCache, error: null })),
      onError,
    );
    const stopHands = subscribeHands(
      matchId,
      (hands) => setState((current) => ({ ...current, hands })),
      onError,
    );

    return () => {
      stopMatch();
      stopHands();
    };
  }, [matchId]);

  return state;
}
