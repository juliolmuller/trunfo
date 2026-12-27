import { type MatchPlayer } from './types';

/**
 * Someone who has a match open: the id of the player they say they are, or
 * `null` for a spectator.
 */
export type PresenceEntry = null | string;

export interface Connected {
  players: number;
  spectators: number;
}

/**
 * How many players and spectators are connected to a match, from its open
 * connections. A player counts once however many devices they use. Anyone who
 * isn't at the table counts as a spectator, the owner included.
 */
export function countConnected(
  entries: readonly PresenceEntry[],
  players: readonly MatchPlayer[],
): Connected {
  const atTheTable = new Set(
    players.filter((player) => player.active && player.kind === 'user').map(({ id }) => id),
  );
  const connected = new Set(entries.filter((entry) => entry !== null && atTheTable.has(entry)));

  return {
    players: connected.size,
    spectators: entries.filter((entry) => entry === null || !atTheTable.has(entry)).length,
  };
}
