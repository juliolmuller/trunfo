import { useEffect, useState } from 'react';

import { type Hand, type Match } from '~/domain/types';

import { subscribeHands, subscribeMatch } from '../matches';

export interface MatchState {
  /**
   * The last failure of either subscription, kept until that subscription
   * delivers again, so the match arriving can't hide a failure of the hands.
   */
  error: Error | null;
  /**
   * `undefined` until the hands load; an empty list is a match with no hands.
   */
  hands: Hand[] | undefined;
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

interface Errors {
  hands: Error | null;
  match: Error | null;
}

/**
 * Subscribes to a match and its hands, live, until the component unmounts.
 */
export function useMatch(matchId: string | undefined): MatchState {
  const [match, setMatch] = useState<Match | null | undefined>(undefined);
  const [hands, setHands] = useState<Hand[] | undefined>(undefined);
  const [stale, setStale] = useState(false);
  const [errors, setErrors] = useState<Errors>({ match: null, hands: null });

  useEffect(() => {
    if (!matchId) {
      return undefined;
    }

    setMatch(undefined);
    setHands(undefined);
    setStale(false);
    setErrors({ match: null, hands: null });

    const stopMatch = subscribeMatch(
      matchId,
      ({ data, fromCache }) => {
        setMatch(data);
        setStale(fromCache);
        setErrors((current) => ({ ...current, match: null }));
      },
      (error) => setErrors((current) => ({ ...current, match: error })),
    );
    const stopHands = subscribeHands(
      matchId,
      (next) => {
        setHands(next);
        setErrors((current) => ({ ...current, hands: null }));
      },
      (error) => setErrors((current) => ({ ...current, hands: error })),
    );

    return () => {
      stopMatch();
      stopHands();
    };
  }, [matchId]);

  return { match, hands, stale, error: errors.match ?? errors.hands };
}
