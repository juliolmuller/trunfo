import { type MatchSettings } from '~/domain/types';

import { type SettingsDraft } from './SettingsFields';

export function draftFromSettings(settings: MatchSettings): SettingsDraft {
  return {
    zeroBidScores: settings.zeroBidScores,
    zeroBidPoints: settings.zeroBidPoints,
    bidSumRule: settings.bidSumRule,
    lateJoinStartingScore: String(settings.lateJoinStartingScore),
  };
}

/**
 * The settings a draft describes. The starting score for late joiners is
 * rounded, as the game has no fractional points, and an empty or invalid one
 * counts as zero.
 */
export function settingsFromDraft(draft: SettingsDraft): MatchSettings {
  return {
    zeroBidScores: draft.zeroBidScores,
    zeroBidPoints: draft.zeroBidPoints,
    bidSumRule: draft.bidSumRule,
    lateJoinStartingScore: Math.round(Number(draft.lateJoinStartingScore) || 0),
  };
}
