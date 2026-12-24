import { describe, expect, it } from 'vitest';

import { buildHand } from '~/test/factories';

import {
  allTricksReported,
  hasReported,
  isValidTricks,
  nextToReport,
  scoringProblem,
  stepToReport,
  tricksWonSum,
} from './reporting';

describe('isValidTricks', () => {
  const hand = buildHand({ cardsPerHand: 3 });

  it('accepts whole numbers from 0 to the cards per hand', () => {
    expect([0, 1, 2, 3].every((tricksWon) => isValidTricks(hand, tricksWon))).toBe(true);
  });

  it('rejects negative, fractional and too high results', () => {
    expect([-1, 0.5, 4].some((tricksWon) => isValidTricks(hand, tricksWon))).toBe(false);
  });
});

describe('tricksWonSum', () => {
  it('adds the reported tricks', () => {
    expect(tricksWonSum(buildHand({ tricksWon: [1, null, 2] }))).toBe(3);
  });
});

describe('hasReported', () => {
  it('counts zero as reported', () => {
    expect(hasReported(buildHand({ tricksWon: [0] }), 'p1')).toBe(true);
  });

  it('is false for a player outside the hand', () => {
    expect(hasReported(buildHand(), 'nobody')).toBe(false);
  });
});

describe('allTricksReported', () => {
  it('is false while a result is missing', () => {
    expect(allTricksReported(buildHand({ tricksWon: [1, 2] }))).toBe(false);
  });
});

describe('scoringProblem', () => {
  describe('while a result is missing', () => {
    it('returns missingResults', () => {
      expect(scoringProblem(buildHand({ cardsPerHand: 3, tricksWon: [1, 2] }))).toBe(
        'missingResults',
      );
    });
  });

  describe('when the tricks do not add up to the cards per hand', () => {
    it('returns sumMismatch', () => {
      expect(scoringProblem(buildHand({ cardsPerHand: 3, tricksWon: [1, 1, 2] }))).toBe(
        'sumMismatch',
      );
    });
  });

  describe('when Σg = r', () => {
    it('returns null', () => {
      expect(scoringProblem(buildHand({ cardsPerHand: 3, tricksWon: [0, 1, 2] }))).toBeNull();
    });
  });
});

describe('nextToReport', () => {
  it('returns the first player without a result, from the lead player', () => {
    expect(nextToReport(buildHand({ leadPlayer: 'p2', tricksWon: [null, 1, null] }))).toBe('p3');
  });

  it('wraps around the table after the last seat', () => {
    expect(nextToReport(buildHand({ leadPlayer: 'p2', tricksWon: [null, 1, 0] }))).toBe('p1');
  });

  it('counts zero as reported', () => {
    expect(nextToReport(buildHand({ tricksWon: [0, null, null] }))).toBe('p2');
  });

  describe('when everyone has reported', () => {
    it('returns null', () => {
      expect(nextToReport(buildHand({ tricksWon: [1, 0, 2] }))).toBeNull();
    });
  });
});

describe('stepToReport', () => {
  it('skips who has a result and goes around the table', () => {
    const hand = buildHand({ tricksWon: [null, 1] });

    expect(stepToReport(hand, 'p1', 1)).toBe('p3');
    expect(stepToReport(hand, 'p3', 1)).toBe('p1');
    expect(stepToReport(hand, 'p1', -1)).toBe('p3');
  });

  it('goes nowhere when only this player is missing', () => {
    expect(stepToReport(buildHand({ tricksWon: [null, 1, 1] }), 'p1', 1)).toBeNull();
  });
});
