import {
  defaultCardsSequence,
  formatCardsSequence,
  MIN_PLAYERS,
  parseCardsSequence,
} from '~/domain/settings';
import { type MatchSettings } from '~/domain/types';

import { type SettingsDraft } from './SettingsFields';

/**
 * The automatic cards sequence depends on the number of players, which is only
 * known when the match starts. Until then it is stored as the default for two
 * players, `1-40`, and `resolveAutoSequence` replaces it at the start.
 */
export const AUTO_SEQUENCE = defaultCardsSequence(MIN_PLAYERS);

export function isAutoSequence(sequence: readonly number[]): boolean {
  return (
    sequence.length === AUTO_SEQUENCE.length
    && sequence.every((value, index) => value === AUTO_SEQUENCE[index])
  );
}

export function draftFromSettings(settings: MatchSettings): SettingsDraft {
  const auto = isAutoSequence(settings.cardsSequence);

  return {
    zeroBidScores: settings.zeroBidScores,
    bidSumRule: settings.bidSumRule,
    lateJoinStartingScore: String(settings.lateJoinStartingScore),
    sequenceMode: auto ? 'auto' : 'custom',
    sequenceText: auto ? '' : formatCardsSequence(settings.cardsSequence),
  };
}

/**
 * The settings a draft describes, or `null` while its custom sequence is
 * invalid.
 */
export function settingsFromDraft(draft: SettingsDraft): MatchSettings | null {
  const cardsSequence =
    draft.sequenceMode === 'auto' ? AUTO_SEQUENCE : parseCardsSequence(draft.sequenceText);

  if (!cardsSequence) {
    return null;
  }

  return {
    zeroBidScores: draft.zeroBidScores,
    bidSumRule: draft.bidSumRule,
    lateJoinStartingScore: Math.round(Number(draft.lateJoinStartingScore) || 0),
    cardsSequence,
  };
}

/**
 * The automatic sequence for the players actually at the table; a custom one
 * stays.
 */
export function resolveAutoSequence(sequence: readonly number[], playerCount: number): number[] {
  return isAutoSequence(sequence) ? defaultCardsSequence(playerCount) : [...sequence];
}
