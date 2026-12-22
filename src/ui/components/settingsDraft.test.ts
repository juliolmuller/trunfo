import { describe, expect, it } from 'vitest';

import { defaultSettings } from '~/domain/settings';

import { draftFromSettings, settingsFromDraft } from './settingsDraft';

describe('settingsFromDraft', () => {
  const draft = {
    zeroBidScores: true,
    zeroBidPoints: -10,
    bidSumRule: 'mustEqual' as const,
  };

  it('builds the settings the draft describes', () => {
    expect(settingsFromDraft(draft)).toEqual({
      zeroBidScores: true,
      zeroBidPoints: -10,
      bidSumRule: 'mustEqual',
    });
  });
});

describe('draftFromSettings', () => {
  it('round-trips through settingsFromDraft', () => {
    const settings = { ...defaultSettings(), zeroBidScores: true, zeroBidPoints: 15 };

    expect(settingsFromDraft(draftFromSettings(settings))).toEqual(settings);
  });
});
