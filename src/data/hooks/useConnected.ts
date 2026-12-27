import { useEffect, useMemo, useState } from 'react';

import { playerOfUser } from '~/domain/players';
import { type Connected, countConnected, type PresenceEntry } from '~/domain/presence';
import { type Match } from '~/domain/types';

import { hasRealtimeDatabase } from '../firebase';

interface StoredEntries {
  entries: null | PresenceEntry[];
  matchId: string;
}

/**
 * How many players and spectators have the match open, live, counting this
 * device among them while the component is mounted. `null` while it isn't
 * known: loading, offline, or when the count can't be read. The match never
 * depends on it, so a failure is only logged.
 */
export function useConnected(
  match: Match | null | undefined,
  userId: null | string | undefined,
): Connected | null {
  const [stored, setStored] = useState<null | StoredEntries>(null);
  const matchId = match?.id;
  const me = match ? playerOfUser(match, userId) : null;
  const playerId = me?.active ? me.id : null;
  // Until the sign-in is known, a player would count as a spectator.
  const ready = userId !== undefined && hasRealtimeDatabase;

  useEffect(() => {
    if (!matchId || !ready) {
      return undefined;
    }

    let left = false;
    let disconnect: (() => void) | undefined;
    const onError = (error: unknown): void => {
      console.warn('[presence] could not follow who is connected', error);
    };

    import('../presence')
      .then(({ connectToMatch }) => {
        if (!left) {
          disconnect = connectToMatch(
            matchId,
            playerId,
            (entries) => setStored({ entries, matchId }),
            onError,
          );
        }
      })
      .catch(onError);

    return () => {
      left = true;
      disconnect?.();
    };
  }, [matchId, playerId, ready]);

  const entries = stored && stored.matchId === matchId ? stored.entries : null;
  const players = match?.players;

  return useMemo(
    () => (entries && players ? countConnected(entries, players) : null),
    [entries, players],
  );
}
