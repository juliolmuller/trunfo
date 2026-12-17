import { describe, expect, it } from 'vitest';

import { defaultSettings } from '~/domain/settings';

import { draftFromSettings, settingsFromDraft } from './settingsDraft';

describe('settingsFromDraft', () => {
  const draft = {
    zeroBidScores: true,
    zeroBidPoints: -10,
    bidSumRule: 'mustEqual' as const,
    lateJoinStartingScore: '-10',
  };

  it('builds the settings the draft describes', () => {
    expect(settingsFromDraft(draft)).toEqual({
      zeroBidScores: true,
      zeroBidPoints: -10,
      bidSumRule: 'mustEqual',
      lateJoinStartingScore: -10,
    });
  });

  describe('with an empty starting score', () => {
    it('uses zero', () => {
      expect(settingsFromDraft({ ...draft, lateJoinStartingScore: '' }).lateJoinStartingScore).toBe(
        0,
      );
    });
  });

  describe('with a fractional starting score', () => {
    it('rounds it', () => {
      expect(
        settingsFromDraft({ ...draft, lateJoinStartingScore: '7.6' }).lateJoinStartingScore,
      ).toBe(8);
    });
  });
});

describe('draftFromSettings', () => {
  it('round-trips through settingsFromDraft', () => {
    const settings = { ...defaultSettings(), zeroBidScores: true, zeroBidPoints: 15 };

    expect(settingsFromDraft(draftFromSettings(settings))).toEqual(settings);
  });
});
