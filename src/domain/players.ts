import { MAX_PLAYERS } from './settings';
import { type Hand, type Match, type MatchPlayer } from './types';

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

export function nextSeat(players: readonly MatchPlayer[]): number {
  return players.reduce((highest, player) => Math.max(highest, player.seat), 0) + 1;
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
 * The score a player joining now starts with: 0, or `lateJoinStartingScore`
 * once a hand was played.
 */
export function joiningScore(match: Pick<Match, 'handsPlayed' | 'settings'>): number {
  return isLateJoin(match.handsPlayed) ? match.settings.lateJoinStartingScore : 0;
}

/**
 * Moves a player one seat up (`-1`) or down (`+1`) and returns the players with
 * renumbered seats, from 1, in the new order.
 */
export function movePlayer(
  players: readonly MatchPlayer[],
  playerId: string,
  offset: -1 | 1,
): MatchPlayer[] {
  const ordered = [...players].sort((first, second) => first.seat - second.seat);
  const from = ordered.findIndex((player) => player.id === playerId);
  const to = from + offset;

  if (from < 0 || to < 0 || to >= ordered.length) {
    return ordered;
  }

  const [moved] = ordered.splice(from, 1) as [MatchPlayer];

  ordered.splice(to, 0, moved);

  return ordered.map((player, index) => ({ ...player, seat: index + 1 }));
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

/**
 * The cards per hand suggested for hand number `handIndex` (from 0), following
 * the cards sequence.
 */
export function suggestedCardsPerHand(
  cardsSequence: readonly number[],
  handIndex: number,
  maxCards: number,
): number {
  const fromSequence = cardsSequence[handIndex] ?? cardsSequence.at(-1) ?? 1;

  return Math.max(1, Math.min(fromSequence, maxCards));
}

/**
 * Whether `handIndex` (from 0) is the last hand of the cards sequence.
 */
export function isLastHandOfSequence(cardsSequence: readonly number[], handIndex: number): boolean {
  return handIndex >= cardsSequence.length - 1;
}
