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
