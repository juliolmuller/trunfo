import { describe, expect, it } from 'vitest';

import {
  areSettingsLocked,
  defaultSettings,
  isValidZeroBidPoints,
  maxCardsPerHand,
  suggestCardsPerHand,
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

describe('defaultSettings', () => {
  it('uses the defaults listed in the rules', () => {
    expect(defaultSettings()).toEqual({
      zeroBidScores: false,
      zeroBidPoints: 5,
      bidSumRule: 'free',
      lateJoinStartingScore: 0,
    });
  });
});

describe('isValidZeroBidPoints', () => {
  it.each([-20, -5, 0, 5, 20])('accepts %d', (points) => {
    expect(isValidZeroBidPoints(points)).toBe(true);
  });

  it.each([-25, 25, 3, 2.5, Number.NaN])('rejects %d', (points) => {
    expect(isValidZeroBidPoints(points)).toBe(false);
  });
});

describe('areSettingsLocked', () => {
  it('is false before the first hand is dealt', () => {
    expect(areSettingsLocked({ handsPlayed: 0, currentHandId: null })).toBe(false);
  });

  it('is true while the first hand is in progress', () => {
    expect(areSettingsLocked({ handsPlayed: 0, currentHandId: 'h0' })).toBe(true);
  });

  it('is true once a hand was played', () => {
    expect(areSettingsLocked({ handsPlayed: 1, currentHandId: null })).toBe(true);
  });

  it('is false again once the first hand is canceled', () => {
    const dealt = { handsPlayed: 0, currentHandId: 'h0' };
    const canceled = { ...dealt, currentHandId: null };

    expect(areSettingsLocked(canceled)).toBe(false);
  });
});

describe('suggestCardsPerHand', () => {
  describe('for the first hand', () => {
    it('suggests one card', () => {
      expect(suggestCardsPerHand([], 8)).toBe(1);
    });
  });

  describe('after a single hand', () => {
    it('adds one card', () => {
      expect(suggestCardsPerHand([3], 8)).toBe(4);
    });
  });

  it('repeats the step between the last two hands', () => {
    expect(suggestCardsPerHand([1, 3], 8)).toBe(5);
    expect(suggestCardsPerHand([6, 5], 8)).toBe(4);
  });

  describe('at the maximum', () => {
    it('stays there once', () => {
      expect(suggestCardsPerHand([7, 8], 8)).toBe(8);
    });

    it('then turns back', () => {
      expect(suggestCardsPerHand([7, 8, 8], 8)).toBe(7);
    });
  });

  describe('at one card', () => {
    it('stays there once, then turns up', () => {
      expect(suggestCardsPerHand([2, 1], 8)).toBe(1);
      expect(suggestCardsPerHand([2, 1, 1], 8)).toBe(2);
    });
  });

  describe('when the table grew and the maximum dropped', () => {
    it('keeps the suggestion within the maximum', () => {
      expect(suggestCardsPerHand([9, 10], 8)).toBe(8);
    });
  });
});
