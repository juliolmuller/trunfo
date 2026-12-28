import { useEffect, useMemo, useState } from 'react';

import { playerOfUser } from '~/domain/players';
import { type Connected, countConnected, type PresenceEntry } from '~/domain/presence';
import { type Match } from '~/domain/types';

import { hasRealtimeDatabase } from '../firebase';
import { LINGER_MS } from '../live';

interface StoredEntries {
  entries: null | PresenceEntry[];
  matchId: string;
  /**
   * Who the count was read for, `null` for a signed-out visitor.
   */
  viewerId: null | string;
}

/**
 * The last count this device saw, for the page to open with it when the person
 * comes back to the match, or goes to another of its pages.
 */
let lastSeen: ({ at: number } & StoredEntries) | null = null;

function recentEntries(
  matchId: string | undefined,
  viewerId: null | string | undefined,
): null | StoredEntries {
  return lastSeen
    && lastSeen.matchId === matchId
    && lastSeen.viewerId === viewerId
    && Date.now() - lastSeen.at < LINGER_MS
    ? lastSeen
    : null;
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
  const matchId = match?.id;
  const [stored, setStored] = useState(() => recentEntries(matchId, userId));
  const me = match ? playerOfUser(match, userId) : null;
  const playerId = me?.active ? me.id : null;

  useEffect(() => {
    // Until the sign-in is known, a player would count as a spectator.
    if (!matchId || userId === undefined || !hasRealtimeDatabase) {
      return undefined;
    }

    let left = false;
    let answered = false;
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
            (entries) => {
              answered = true;
              lastSeen = { at: Date.now(), entries, matchId, viewerId: userId };
              setStored(lastSeen);
            },
            onError,
          );
        }
      })
      .catch(onError);

    return () => {
      left = true;
      disconnect?.();

      // The count was live until now, unless it only came from an earlier visit.
      if (answered && lastSeen?.matchId === matchId) {
        lastSeen = { ...lastSeen, at: Date.now() };
      }
    };
  }, [matchId, playerId, userId]);

  const entries =
    stored && stored.matchId === matchId && stored.viewerId === userId ? stored.entries : null;
  const players = match?.players;

  return useMemo(
    () => (entries && players ? countConnected(entries, players) : null),
    [entries, players],
  );
}
