import { type HandEntry, type MatchSettings } from './types';

/**
 * Points per trick when a bid is hit, and per trick of difference when it is
 * missed.
 */
export const POINTS_PER_TRICK = 10;

/**
 * Points for hitting a bid of zero when `zeroBidScores` is on. The value is
 * still an open question in docs/rules.md; 5 is the value the table used so
 * far.
 */
export const ZERO_BID_POINTS = 5;

/**
 * The hand score of one player, as defined in docs/rules.md#scoring.
 */
export function handScore(
  bid: number,
  tricksWon: number,
  settings: Pick<MatchSettings, 'zeroBidScores'> = { zeroBidScores: false },
): number {
  if (bid === tricksWon) {
    if (bid === 0 && settings.zeroBidScores) {
      return ZERO_BID_POINTS;
    }

    return tricksWon * POINTS_PER_TRICK;
  }

  return -Math.abs(bid - tricksWon) * POINTS_PER_TRICK;
}

/**
 * The hand score of an entry, or `null` while its bid or result is missing.
 */
export function entryScore(
  entry: HandEntry | undefined,
  settings: Pick<MatchSettings, 'zeroBidScores'>,
): null | number {
  if (!entry || entry.bid === null || entry.tricksWon === null) {
    return null;
  }

  return handScore(entry.bid, entry.tricksWon, settings);
}

export function isBidHit(entry: HandEntry | undefined): boolean {
  return !!entry && entry.bid !== null && entry.bid === entry.tricksWon;
}
