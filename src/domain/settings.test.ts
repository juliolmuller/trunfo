import { describe, expect, it } from 'vitest';

import {
  defaultCardsSequence,
  defaultSettings,
  formatCardsSequence,
  MAX_SEQUENCE_LENGTH,
  maxCardsPerHand,
  parseCardsSequence,
  resolveSequence,
} from './settings';

describe('maxCardsPerHand', () => {
  it('returns ⌊80 / j⌋', () => {
    expect(maxCardsPerHand(10)).toBe(8);
    expect(maxCardsPerHand(3)).toBe(26);
  });

  it('returns 40 for two players', () => {
    expect(maxCardsPerHand(2)).toBe(40);
  });

  it('returns 4 for twenty players', () => {
    expect(maxCardsPerHand(20)).toBe(4);
  });

  describe('without players', () => {
    it('returns zero', () => {
      expect(maxCardsPerHand(0)).toBe(0);
    });
  });
});

describe('defaultCardsSequence', () => {
  it('goes from 1 up to the maximum cards per hand', () => {
    expect(defaultCardsSequence(10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('defaultSettings', () => {
  it('uses the defaults listed in the rules', () => {
    expect(defaultSettings(16)).toEqual({
      zeroBidScores: false,
      autoSequence: false,
      cardsSequence: [1, 2, 3, 4, 5],
      bidSumRule: 'free',
      lateJoinStartingScore: 0,
    });
  });

  describe('for a new match, before the players are known', () => {
    it('makes the cards sequence automatic', () => {
      expect(defaultSettings()).toMatchObject({
        autoSequence: true,
        cardsSequence: defaultCardsSequence(2),
      });
    });
  });
});

describe('resolveSequence', () => {
  it('fixes an automatic sequence for the players at the table', () => {
    expect(resolveSequence(defaultSettings(), 10)).toMatchObject({
      autoSequence: false,
      cardsSequence: [1, 2, 3, 4, 5, 6, 7, 8],
    });
  });

  it('keeps a custom sequence', () => {
    const custom = { ...defaultSettings(), autoSequence: false, cardsSequence: [3, 2, 1] };

    expect(resolveSequence(custom, 10)).toBe(custom);
  });
});

describe('parseCardsSequence', () => {
  it('reads comma separated values', () => {
    expect(parseCardsSequence('1, 2, 3')).toEqual([1, 2, 3]);
  });

  it('expands ascending and descending ranges', () => {
    expect(parseCardsSequence('1-3, 3-1')).toEqual([1, 2, 3, 3, 2, 1]);
  });

  it('accepts spaces and semicolons as separators', () => {
    expect(parseCardsSequence('2 4;6')).toEqual([2, 4, 6]);
  });

  describe('with invalid text', () => {
    it('returns null for an empty text', () => {
      expect(parseCardsSequence('  ')).toBeNull();
    });

    it('returns null for words', () => {
      expect(parseCardsSequence('1, dois')).toBeNull();
    });

    it('returns null for zero cards', () => {
      expect(parseCardsSequence('0, 1')).toBeNull();
    });

    it('returns null above the 40 cards two players can get', () => {
      expect(parseCardsSequence('41')).toBeNull();
    });

    it('returns null for a range that ends above 40 cards', () => {
      expect(parseCardsSequence('1-1000000000')).toBeNull();
    });

    it('returns null for a range that starts above 40 cards', () => {
      expect(parseCardsSequence('18014398509481984-1')).toBeNull();
    });

    it('returns null for a range that starts at zero', () => {
      expect(parseCardsSequence('0-3')).toBeNull();
    });

    it('returns null for a malformed range', () => {
      expect(parseCardsSequence('1-2-3')).toBeNull();
    });
  });

  describe('with the length limit', () => {
    it('accepts a sequence of exactly 200 hands', () => {
      expect(parseCardsSequence('1-40, 40-1, 1-40, 40-1, 1-40')).toHaveLength(MAX_SEQUENCE_LENGTH);
    });

    it('returns null for a sequence longer than 200 hands', () => {
      expect(parseCardsSequence('1-40, 40-1, 1-40, 40-1, 1-40, 1')).toBeNull();
    });
  });
});

describe('formatCardsSequence', () => {
  it('collapses runs of three or more', () => {
    expect(formatCardsSequence([1, 2, 3, 4, 5])).toBe('1-5');
  });

  it('collapses descending runs', () => {
    expect(formatCardsSequence([1, 2, 3, 3, 2, 1])).toBe('1-3, 3-1');
  });

  it('keeps short runs as single values', () => {
    expect(formatCardsSequence([1, 2, 5])).toBe('1, 2, 5');
  });

  it('round-trips through parseCardsSequence', () => {
    const sequence = [1, 2, 3, 4, 8, 8, 7, 6];

    expect(parseCardsSequence(formatCardsSequence(sequence))).toEqual(sequence);
  });
});
