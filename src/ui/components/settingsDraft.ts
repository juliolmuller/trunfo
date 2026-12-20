import { type MatchSettings } from '~/domain/types';

import { type SettingsDraft } from './SettingsFields';

export function draftFromSettings(settings: MatchSettings): SettingsDraft {
  return {
    zeroBidScores: settings.zeroBidScores,
    zeroBidPoints: settings.zeroBidPoints,
    bidSumRule: settings.bidSumRule,
  };
}

/**
 * The settings a draft describes.
 */
export function settingsFromDraft(draft: SettingsDraft): MatchSettings {
  return {
    zeroBidScores: draft.zeroBidScores,
    zeroBidPoints: draft.zeroBidPoints,
    bidSumRule: draft.bidSumRule,
  };
}
