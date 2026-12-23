import { MAX_PLAYERS } from './settings';
import { type Hand, type Match, type MatchPlayer, MatchStatus } from './types';

/**
 * Players still at the table, in seat order.
 */
export function activePlayers(players: readonly MatchPlayer[]): MatchPlayer[] {
  return players
    .filter((player) => player.active)
    .sort((first, second) => first.seat - second.seat);
}

/**
 * Whether one more player can sit at the table: at most `MAX_PLAYERS` are
 * active. Players who left don't count.
 */
export function hasRoomForPlayer(match: Pick<Match, 'players'>): boolean {
  return activePlayers(match.players).length < MAX_PLAYERS;
}

/**
 * Whether the owner can take a player off the table now: only between hands,
 * never while one is dealt (docs/decisions.md#d13-answers-to-open-questions).
 */
export function canRemovePlayers(match: Pick<Match, 'currentHandId'>): boolean {
  return match.currentHandId === null;
}

/**
 * Whether a player who left can come back now: only while the match is open to
 * players again (`PLAYERS_JOINING`,
 * docs/decisions.md#d13-answers-to-open-questions) and between hands.
 */
export function canBringBackPlayers(match: Pick<Match, 'currentHandId' | 'status'>): boolean {
  return match.status === MatchStatus.PLAYERS_JOINING && match.currentHandId === null;
}

/**
 * The player a signed-in user controls in a match, if any.
 */
export function playerOfUser(
  match: Pick<Match, 'players'>,
  userId: null | string | undefined,
): MatchPlayer | null {
  if (!userId) {
    return null;
  }

  return match.players.find((player) => player.kind === 'user' && player.userId === userId) ?? null;
}

/**
 * Whether a player joining now is a late joiner: the first hand has already
 * been played.
 */
export function isLateJoin(handsPlayed: number): boolean {
  return handsPlayed > 0;
}

/**
 * Whether the owner can change a player's starting score: only a late joiner's,
 * as the table agrees on it when they sit down (docs/rules.md#late-joiners).
 */
export function canEditStartingScore(player: Pick<MatchPlayer, 'lateJoiner'>): boolean {
  return player.lateJoiner;
}

/**
 * Whether the owner can choose a player's avatar: only a guest's, since a user
 * player shows the photo of their own profile
 * (docs/decisions.md#d23-the-owner-chooses-the-avatar-of-guests).
 */
export function canChooseAvatar(player: Pick<MatchPlayer, 'kind'>): boolean {
  return player.kind === 'guest';
}

/**
 * Moves a player to the position `to` (from 0) among `players`, and returns the
 * players in the new order. The seats `players` had are handed out again in the
 * new order, not renumbered, so a player left out of `players` (one who left
 * the table) keeps a seat no one else takes, and gets it back when they return.
 * An unknown player or a position off the table keeps the order.
 */
export function movePlayer(
  players: readonly MatchPlayer[],
  playerId: string,
  to: number,
): MatchPlayer[] {
  const ordered = [...players].sort((first, second) => first.seat - second.seat);
  const from = ordered.findIndex((player) => player.id === playerId);

  if (from < 0 || to < 0 || to >= ordered.length || from === to) {
    return ordered;
  }

  const seats = ordered.map((player) => player.seat);
  const [moved] = ordered.splice(from, 1) as [MatchPlayer];

  ordered.splice(to, 0, moved);

  return ordered.map((player, index) => ({ ...player, seat: seats[index] as number }));
}

/**
 * The lead player of the next hand: clockwise from the previous hand's lead,
 * among the players still at the table. The first seat leads the first hand.
 */
export function nextLeadPlayer(
  players: readonly MatchPlayer[],
  previousHand: null | Pick<Hand, 'leadPlayer'>,
): null | string {
  const active = activePlayers(players);

  if (active.length === 0) {
    return null;
  }

  if (!previousHand) {
    return (active[0] as MatchPlayer).id;
  }

  const previous = players.find((player) => player.id === previousHand.leadPlayer);
  const previousSeat = previous?.seat ?? 0;
  const next = active.find((player) => player.seat > previousSeat) ?? active[0];

  return (next as MatchPlayer).id;
}
