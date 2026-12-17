import {
  defaultCardsSequence,
  formatCardsSequence,
  MIN_PLAYERS,
  parseCardsSequence,
  resolveSequence,
} from '~/domain/settings';
import { type MatchSettings } from '~/domain/types';

import { type SettingsDraft } from './SettingsFields';

/**
 * What an automatic sequence stores until the match starts: the sequence for
 * two players, `1-40` (see `MatchSettings.autoSequence`).
 */
export const AUTO_SEQUENCE = defaultCardsSequence(MIN_PLAYERS);

export function draftFromSettings(settings: MatchSettings): SettingsDraft {
  return {
    zeroBidScores: settings.zeroBidScores,
    bidSumRule: settings.bidSumRule,
    lateJoinStartingScore: String(settings.lateJoinStartingScore),
    sequenceMode: settings.autoSequence ? 'auto' : 'custom',
    sequenceText: settings.autoSequence ? '' : formatCardsSequence(settings.cardsSequence),
  };
}

/**
 * The settings a draft describes, or `null` while its custom sequence is
 * invalid. Once the match started, pass the number of players at the table: an
 * automatic sequence is then fixed for them right away, and is `null` with too
 * few of them to work one out.
 */
export function settingsFromDraft(
  draft: SettingsDraft,
  playerCount?: number,
): MatchSettings | null {
  const auto = draft.sequenceMode === 'auto';
  const cardsSequence = auto ? AUTO_SEQUENCE : parseCardsSequence(draft.sequenceText);

  if (!cardsSequence || (auto && playerCount !== undefined && playerCount < MIN_PLAYERS)) {
    return null;
  }

  const settings: MatchSettings = {
    zeroBidScores: draft.zeroBidScores,
    bidSumRule: draft.bidSumRule,
    lateJoinStartingScore: Math.round(Number(draft.lateJoinStartingScore) || 0),
    autoSequence: auto,
    cardsSequence,
  };

  return playerCount === undefined ? settings : resolveSequence(settings, playerCount);
}
