import { useEffect, useMemo, useState } from 'react';

import { playerOfUser } from '~/domain/players';
import { type Connected, countConnected, type PresenceEntry } from '~/domain/presence';
import { type Match } from '~/domain/types';

import { hasRealtimeDatabase } from '../firebase';
import { LINGER_MS } from '../live';
import { currentSession } from '../session';

interface StoredEntries {
  entries: null | PresenceEntry[];
  matchId: string;
  /**
   * The session it was read in, which it doesn't outlive.
   */
  session: number;
}

/**
 * The last count this device saw, for the page to open with it when the person
 * comes back to the match, or goes to another of its pages.
 */
let lastSeen: ({ at: number } & StoredEntries) | null = null;

function recentEntries(matchId: string | undefined, session: number): null | StoredEntries {
  return lastSeen
    && lastSeen.matchId === matchId
    && lastSeen.session === session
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
  const session = currentSession();
  const [stored, setStored] = useState(() => recentEntries(matchId, session));
  const me = match ? playerOfUser(match, userId) : null;
  const playerId = me?.active ? me.id : null;
  // Until the sign-in is known, a player would count as a spectator.
  const ready = userId !== undefined && hasRealtimeDatabase;

  useEffect(() => {
    if (!matchId || !ready) {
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
              lastSeen = { at: Date.now(), entries, matchId, session };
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
  }, [matchId, playerId, ready, session]);

  const entries =
    stored && stored.matchId === matchId && stored.session === session ? stored.entries : null;
  const players = match?.players;

  return useMemo(
    () => (entries && players ? countConnected(entries, players) : null),
    [entries, players],
  );
}
