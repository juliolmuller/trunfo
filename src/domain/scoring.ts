import { type HandEntry, type MatchSettings } from './types';

/**
 * Points per trick when a bid is hit, and per trick of difference when it is
 * missed.
 */
export const POINTS_PER_TRICK = 10;

/**
 * The settings that score a hit zero bid: `zeroBidPoints` when `zeroBidScores`
 * is on, otherwise 0 like any other hit of no tricks.
 */
export type ZeroBidSettings = Pick<MatchSettings, 'zeroBidPoints' | 'zeroBidScores'>;

/**
 * The hand score of one player, as defined in docs/rules.md#scoring.
 */
export function handScore(
  bid: number,
  tricksWon: number,
  settings: ZeroBidSettings = { zeroBidScores: false, zeroBidPoints: 0 },
): number {
  if (bid === tricksWon) {
    if (bid === 0 && settings.zeroBidScores) {
      return settings.zeroBidPoints;
    }

    return tricksWon * POINTS_PER_TRICK;
  }

  return -Math.abs(bid - tricksWon) * POINTS_PER_TRICK;
}

/**
 * The hand score of an entry, or `null` while its bid or result is missing.
 */
export function entryScore(entry: HandEntry | undefined, settings: ZeroBidSettings): null | number {
  if (!entry || entry.bid === null || entry.tricksWon === null) {
    return null;
  }

  return handScore(entry.bid, entry.tricksWon, settings);
}

export function isBidHit(entry: HandEntry | undefined): boolean {
  return !!entry && entry.bid !== null && entry.bid === entry.tricksWon;
}
