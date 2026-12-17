import { describe, expect, it } from 'vitest';

import { entryScore, handScore, isBidHit } from './scoring';

describe('handScore', () => {
  describe('when the bid is hit', () => {
    it('returns ten points per trick won', () => {
      expect(handScore(3, 3)).toBe(30);
    });

    it('returns ten points for a single trick', () => {
      expect(handScore(1, 1)).toBe(10);
    });
  });

  describe('when a bid of zero is hit', () => {
    describe('without zeroBidScores', () => {
      it('returns zero', () => {
        expect(handScore(0, 0, { zeroBidScores: false, zeroBidPoints: 10 })).toBe(0);
      });
    });

    describe('with zeroBidScores', () => {
      it('returns the zero bid points', () => {
        expect(handScore(0, 0, { zeroBidScores: true, zeroBidPoints: 15 })).toBe(15);
      });

      it('returns negative zero bid points', () => {
        expect(handScore(0, 0, { zeroBidScores: true, zeroBidPoints: -20 })).toBe(-20);
      });
    });
  });

  describe('when the bid is missed', () => {
    it('loses ten points per trick of difference when the player won fewer', () => {
      expect(handScore(3, 1)).toBe(-20);
    });

    it('loses ten points per trick of difference when the player won more', () => {
      expect(handScore(0, 4)).toBe(-40);
    });

    it('ignores zeroBidScores', () => {
      expect(handScore(0, 1, { zeroBidScores: true, zeroBidPoints: 5 })).toBe(-10);
    });
  });
});

describe('entryScore', () => {
  const settings = { zeroBidScores: false, zeroBidPoints: 5 };

  describe('without an entry', () => {
    it('returns null', () => {
      expect(entryScore(undefined, settings)).toBeNull();
    });
  });

  describe('when the bid or the result is missing', () => {
    it('returns null', () => {
      expect(entryScore({ bid: 2, tricksWon: null }, settings)).toBeNull();
      expect(entryScore({ bid: null, tricksWon: 2 }, settings)).toBeNull();
    });
  });

  describe('with both values', () => {
    it('returns the hand score', () => {
      expect(entryScore({ bid: 2, tricksWon: 2 }, settings)).toBe(20);
    });
  });
});

describe('isBidHit', () => {
  it('is true when bid and tricks won match', () => {
    expect(isBidHit({ bid: 0, tricksWon: 0 })).toBe(true);
  });

  it('is false when they differ', () => {
    expect(isBidHit({ bid: 1, tricksWon: 0 })).toBe(false);
  });

  it('is false while a value is missing', () => {
    expect(isBidHit({ bid: null, tricksWon: null })).toBe(false);
    expect(isBidHit(undefined)).toBe(false);
  });
});
