import { BidSumRule, type MatchSettings } from './types';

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
 * `1, 2, 3, …, ⌊80 / j⌋`.
 */
export function defaultCardsSequence(playerCount: number): number[] {
  return Array.from({ length: maxCardsPerHand(playerCount) }, (_, index) => index + 1);
}

/**
 * The default settings. Without a number of players, as for a new match, the
 * cards sequence is automatic, fixed when the match starts.
 */
export function defaultSettings(playerCount?: number): MatchSettings {
  return {
    zeroBidScores: false,
    autoSequence: playerCount === undefined,
    cardsSequence: defaultCardsSequence(playerCount ?? MIN_PLAYERS),
    bidSumRule: BidSumRule.FREE,
    lateJoinStartingScore: 0,
  };
}

/**
 * The settings with an automatic cards sequence fixed for `playerCount`
 * players; a custom sequence stays as it is.
 */
export function resolveSequence(settings: MatchSettings, playerCount: number): MatchSettings {
  return settings.autoSequence
    ? { ...settings, autoSequence: false, cardsSequence: defaultCardsSequence(playerCount) }
    : settings;
}

/**
 * The most hands a cards sequence can list. The security rules enforce the same
 * limit.
 */
export const MAX_SEQUENCE_LENGTH = 200;

/**
 * Parses a cards sequence typed by a person, such as `1, 2, 3` or `1-5, 5-1`.
 * Returns `null` when the text is not a valid sequence.
 */
export function parseCardsSequence(text: string): null | number[] {
  const parts = text
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  const maxForTwoPlayers = maxCardsPerHand(MIN_PLAYERS);
  const isCardCount = (value: number) =>
    Number.isInteger(value) && value >= 1 && value <= maxForTwoPlayers;
  const sequence: number[] = [];

  for (const part of parts) {
    const range = /^(\d+)-(\d+)$/.exec(part);

    if (range) {
      const from = Number(range[1]);
      const to = Number(range[2]);

      // Check the ends first, so a range like `1-1000000000` is never expanded.
      if (!isCardCount(from) || !isCardCount(to)) {
        return null;
      }

      const step = from <= to ? 1 : -1;

      for (let value = from; value !== to + step; value += step) {
        sequence.push(value);
      }
    } else if (/^\d+$/.test(part) && isCardCount(Number(part))) {
      sequence.push(Number(part));
    } else {
      return null;
    }

    if (sequence.length > MAX_SEQUENCE_LENGTH) {
      return null;
    }
  }

  return sequence;
}

/**
 * Formats a sequence compactly, collapsing runs: `[1, 2, 3, 5]` → `1-3, 5`.
 */
export function formatCardsSequence(sequence: readonly number[]): string {
  const parts: string[] = [];
  let start = 0;

  for (let index = 1; index <= sequence.length; index += 1) {
    const first = sequence[start] as number;
    const previous = sequence[index - 1] as number;
    const current = sequence[index];
    const step = previous - (sequence[index - 2] ?? previous);
    const continues =
      current !== undefined
      && Math.abs(current - previous) === 1
      && (index - start === 1 || current - previous === step);

    if (!continues) {
      parts.push(
        index - start >= 3 ? `${first}-${previous}` : sequence.slice(start, index).join(', '),
      );
      start = index;
    }
  }

  return parts.join(', ');
}
