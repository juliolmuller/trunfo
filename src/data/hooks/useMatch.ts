import { useEffect, useState } from 'react';

import { type Hand, type Match } from '~/domain/types';

import { handsSource, matchSource } from '../matchSources';
import { useLive } from './useLive';
import { useOnline } from './useOnline';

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
   * server, for longer than `STALE_GRACE_MS`.
   */
  stale: boolean;
}

/**
 * How long a cached copy waits for the server before it counts as stale: the
 * answer mostly comes within an instant, and the notice would only flash.
 */
export const STALE_GRACE_MS = 2_000;

/**
 * Follows a match and its hands, live, until the component unmounts.
 */
export function useMatch(matchId: string | undefined): MatchState {
  const match = useLive(matchSource, matchId);
  const hands = useLive(handsSource, matchId);
  const online = useOnline();
  const cached = match.data?.fromCache ?? false;
  const [overdue, setOverdue] = useState(false);

  useEffect(() => {
    if (!cached) {
      return undefined;
    }

    const timer = setTimeout(() => setOverdue(true), STALE_GRACE_MS);

    return () => {
      clearTimeout(timer);
      setOverdue(false);
    };
  }, [cached, matchId]);

  return {
    match: match.data?.data,
    hands: hands.data,
    // Offline, no answer is coming.
    stale: cached && (overdue || !online),
    error: match.error ?? hands.error,
  };
}
