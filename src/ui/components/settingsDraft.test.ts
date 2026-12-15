import { describe, expect, it } from 'vitest';

import { defaultSettings } from '~/domain/settings';

import {
  AUTO_SEQUENCE,
  draftFromSettings,
  resolveAutoSequence,
  settingsFromDraft,
} from './settingsDraft';

describe('settingsFromDraft', () => {
  const draft = {
    zeroBidScores: true,
    bidSumRule: 'mustEqual' as const,
    lateJoinStartingScore: '-10',
    sequenceMode: 'custom' as const,
    sequenceText: '1-3, 3-1',
  };

  it('builds settings from a custom sequence', () => {
    expect(settingsFromDraft(draft)).toEqual({
      zeroBidScores: true,
      bidSumRule: 'mustEqual',
      lateJoinStartingScore: -10,
      cardsSequence: [1, 2, 3, 3, 2, 1],
    });
  });

  it('stores the automatic sequence as the two-player default', () => {
    expect(settingsFromDraft({ ...draft, sequenceMode: 'auto' })?.cardsSequence).toEqual(
      AUTO_SEQUENCE,
    );
  });

  describe('with an invalid custom sequence', () => {
    it('returns null', () => {
      expect(settingsFromDraft({ ...draft, sequenceText: 'muitas' })).toBeNull();
    });
  });

  describe('with an empty starting score', () => {
    it('uses zero', () => {
      expect(
        settingsFromDraft({ ...draft, lateJoinStartingScore: '' })?.lateJoinStartingScore,
      ).toBe(0);
    });
  });
});

describe('draftFromSettings', () => {
  it('reads the automatic sequence as auto', () => {
    expect(
      draftFromSettings({ ...defaultSettings(), cardsSequence: AUTO_SEQUENCE }).sequenceMode,
    ).toBe('auto');
  });

  it('formats a custom sequence', () => {
    expect(
      draftFromSettings({ ...defaultSettings(), cardsSequence: [1, 2, 3, 3, 2, 1] }).sequenceText,
    ).toBe('1-3, 3-1');
  });
});

describe('resolveAutoSequence', () => {
  it('fits the automatic sequence to the players at the table', () => {
    expect(resolveAutoSequence(AUTO_SEQUENCE, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('keeps a custom sequence', () => {
    expect(resolveAutoSequence([3, 2, 1], 10)).toEqual([3, 2, 1]);
  });
});
