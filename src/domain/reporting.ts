import { biddingOrder } from './bidding';
import { type Hand } from './types';

/**
 * `Σg`: the sum of the tricks won reported so far.
 */
export function tricksWonSum(hand: Pick<Hand, 'entries'>): number {
  return Object.values(hand.entries).reduce((sum, entry) => sum + (entry.tricksWon ?? 0), 0);
}

/**
 * Whether `tricksWon` is a result anyone could report in the hand: a whole
 * number from 0 to the cards per hand.
 */
export function isValidTricks(hand: Pick<Hand, 'cardsPerHand'>, tricksWon: number): boolean {
  return Number.isInteger(tricksWon) && tricksWon >= 0 && tricksWon <= hand.cardsPerHand;
}

export function hasReported(hand: Pick<Hand, 'entries'>, playerId: string): boolean {
  const tricksWon = hand.entries[playerId]?.tricksWon;

  return tricksWon !== null && tricksWon !== undefined;
}

export function allTricksReported(hand: Pick<Hand, 'entries' | 'players'>): boolean {
  return hand.players.every((playerId) => hasReported(hand, playerId));
}

/**
 * The next player whose result the owner collects: the first one in bidding
 * order, from the lead player, who has not reported yet. `null` when everyone
 * has reported. `exceptPlayerId` leaves one player out, such as the one whose
 * result is being saved.
 */
export function nextToReport(
  hand: Pick<Hand, 'entries' | 'leadPlayer' | 'players'>,
  exceptPlayerId?: string,
): null | string {
  return (
    biddingOrder(hand).find(
      (playerId) => playerId !== exceptPlayerId && !hasReported(hand, playerId),
    ) ?? null
  );
}

/**
 * The player without a result who comes after (`1`) or before (`-1`) the one
 * given, in the same order as `nextToReport`, going around the table. `null`
 * when nobody else is missing.
 */
export function stepToReport(
  hand: Pick<Hand, 'entries' | 'leadPlayer' | 'players'>,
  playerId: string,
  direction: -1 | 1,
): null | string {
  const order = biddingOrder(hand);
  const from = order.indexOf(playerId);
  const around = [...order.slice(from + 1), ...order.slice(0, Math.max(from, 0))];
  const missing = around.filter((id) => !hasReported(hand, id));

  return missing.at(direction > 0 ? 0 : -1) ?? null;
}

export type ScoringProblem = 'missingResults' | 'sumMismatch';

/**
 * Why the owner can't close the hand yet, or `null` when every player reported
 * and the tricks add up to the tricks in the hand: `Σg = r`.
 */
export function scoringProblem(
  hand: Pick<Hand, 'cardsPerHand' | 'entries' | 'players'>,
): null | ScoringProblem {
  if (!allTricksReported(hand)) {
    return 'missingResults';
  }

  return tricksWonSum(hand) === hand.cardsPerHand ? null : 'sumMismatch';
}
