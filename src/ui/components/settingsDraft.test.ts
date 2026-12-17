import { describe, expect, it } from 'vitest';

import { defaultSettings } from '~/domain/settings';

import { AUTO_SEQUENCE, draftFromSettings, settingsFromDraft } from './settingsDraft';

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
      autoSequence: false,
      cardsSequence: [1, 2, 3, 3, 2, 1],
    });
  });

  it('marks an automatic sequence, stored as the two-player default', () => {
    expect(settingsFromDraft({ ...draft, sequenceMode: 'auto' })).toMatchObject({
      autoSequence: true,
      cardsSequence: AUTO_SEQUENCE,
    });
  });

  it('keeps a custom sequence equal to the automatic one as custom', () => {
    expect(settingsFromDraft({ ...draft, sequenceText: '1-40' })?.autoSequence).toBe(false);
  });

  describe('once the match started', () => {
    it('fixes an automatic sequence for the players at the table', () => {
      expect(settingsFromDraft({ ...draft, sequenceMode: 'auto' }, 10)).toMatchObject({
        autoSequence: false,
        cardsSequence: [1, 2, 3, 4, 5, 6, 7, 8],
      });
    });

    it('returns null for an automatic sequence with fewer than two players', () => {
      expect(settingsFromDraft({ ...draft, sequenceMode: 'auto' }, 1)).toBeNull();
      expect(settingsFromDraft({ ...draft, sequenceMode: 'auto' }, 0)).toBeNull();
    });

    it('keeps a custom sequence with fewer than two players', () => {
      expect(settingsFromDraft(draft, 1)).not.toBeNull();
    });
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
  it('reads an automatic sequence as auto', () => {
    expect(draftFromSettings(defaultSettings()).sequenceMode).toBe('auto');
  });

  it('reads a custom sequence equal to the automatic one as custom', () => {
    expect(
      draftFromSettings({ ...defaultSettings(), autoSequence: false, cardsSequence: AUTO_SEQUENCE })
        .sequenceMode,
    ).toBe('custom');
  });

  it('formats a custom sequence', () => {
    expect(
      draftFromSettings({
        ...defaultSettings(),
        autoSequence: false,
        cardsSequence: [1, 2, 3, 3, 2, 1],
      }).sequenceText,
    ).toBe('1-3, 3-1');
  });
});
