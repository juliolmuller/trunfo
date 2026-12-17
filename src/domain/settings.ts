import { BidSumRule, type Match, type MatchSettings } from './types';

/**
 * The Elfer Raus deck used for Trunfo: four colors of cards numbered 1 to 20.
 */
export const DECK_SIZE = 80;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 20;
export const MAX_NAME_LENGTH = 40;

/**
 * The most cards each of `playerCount` players can be dealt: `⌊80 / j⌋`.
 */
export function maxCardsPerHand(playerCount: number): number {
  if (playerCount < 1) {
    return 0;
  }

  return Math.floor(DECK_SIZE / playerCount);
}

/**
 * The points for a hit zero bid, when `zeroBidScores` is on, go from −20 to +20
 * in steps of 5 (docs/decisions.md#d13-answers-to-open-questions).
 */
export const ZERO_BID_POINTS_MIN = -20;
export const ZERO_BID_POINTS_MAX = 20;
export const ZERO_BID_POINTS_STEP = 5;
export const DEFAULT_ZERO_BID_POINTS = 5;

export function isValidZeroBidPoints(points: number): boolean {
  return (
    Number.isInteger(points)
    && points >= ZERO_BID_POINTS_MIN
    && points <= ZERO_BID_POINTS_MAX
    && points % ZERO_BID_POINTS_STEP === 0
  );
}

/**
 * The settings of a new match.
 */
export function defaultSettings(): MatchSettings {
  return {
    zeroBidScores: false,
    zeroBidPoints: DEFAULT_ZERO_BID_POINTS,
    bidSumRule: BidSumRule.FREE,
    lateJoinStartingScore: 0,
  };
}

/**
 * Whether the settings are fixed: they are from the first hand dealt on, while
 * the name and the players can still change
 * (docs/decisions.md#d13-answers-to-open-questions). A canceled hand leaves no
 * record, so canceling the only hand dealt so far unlocks them again.
 */
export function areSettingsLocked(match: Pick<Match, 'currentHandId' | 'handsPlayed'>): boolean {
  return match.handsPlayed > 0 || match.currentHandId !== null;
}

/**
 * The cards per hand suggested for the next hand, from the cards per hand of
 * the hands played so far, in order: 1 for the first hand, then the last number
 * plus the step between the last two hands (+1 after a single hand). At the
 * maximum for the players at the table the suggestion stays there once, then
 * the step turns back (7, 8 → 8; 7, 8, 8 → 7), and the same at 1.
 */
export function suggestCardsPerHand(played: readonly number[], maxCards: number): number {
  const last = played.at(-1);

  if (last === undefined) {
    return 1;
  }

  const before = played.at(-2);
  let step = before === undefined ? 1 : last - before;

  if (step === 0) {
    step = last >= maxCards ? -1 : 1;
  }

  return Math.max(1, Math.min(last + step, maxCards));
}
