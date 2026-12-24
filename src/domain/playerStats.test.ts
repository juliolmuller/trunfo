import { describe, expect, it } from 'vitest';

import { buildHand, buildPlayer } from '~/test/factories';

import { playerStats } from './playerStats';
import { type Hand } from './types';

const CLOSED = new Date('2026-12-15T21:00:00Z');
const SETTINGS = { zeroBidPoints: 5, zeroBidScores: false };
const player = buildPlayer({ id: 'p1' });

/**
 * One closed hand per `[bid, tricksWon]` of the player.
 */
function buildHands(...entries: Array<[bid: number, tricksWon: number]>): Hand[] {
  return entries.map(([bid, tricksWon], index) =>
    buildHand({
      bids: [bid],
      cardsPerHand: 5,
      closedAt: CLOSED,
      index,
      players: ['p1'],
      tricksWon: [tricksWon],
    }),
  );
}

describe('playerStats', () => {
  it('lists each hand with its outcome, score and running total', () => {
    const { hands, totalScore } = playerStats(player, buildHands([2, 2], [3, 1], [0, 0]), SETTINGS);

    expect(hands).toMatchObject([
      { bid: 2, outcome: 'hit', score: 20, totalScore: 20, tricksWon: 2 },
      { bid: 3, outcome: 'missed', score: -20, totalScore: 0, tricksWon: 1 },
      { bid: 0, outcome: 'zeroHit', score: 0, totalScore: 0, tricksWon: 0 },
    ]);
    expect(totalScore).toBe(0);
  });

  it('orders the hands as they were played', () => {
    const { hands } = playerStats(player, buildHands([1, 1], [2, 2]).reverse(), SETTINGS);

    expect(hands.map(({ hand }) => hand.index)).toEqual([0, 1]);
  });

  it('counts a hit zero bid apart, and as a hit in the hit rate', () => {
    const { hitRate, missRate, outcomes } = playerStats(
      player,
      buildHands([1, 1], [0, 0], [0, 1], [2, 0]),
      SETTINGS,
    );

    expect(outcomes).toEqual({ hit: 1, missed: 2, zeroHit: 1 });
    expect(hitRate).toBe(0.5);
    expect(missRate).toBe(0.5);
  });

  it('tells winning more tricks than bid from winning fewer', () => {
    const { missedOver, missedUnder } = playerStats(
      player,
      buildHands([1, 3], [0, 1], [2, 0], [1, 1]),
      SETTINGS,
    );

    expect([missedOver, missedUnder]).toEqual([2, 1]);
  });

  it('splits the points into won and lost, with their average', () => {
    const { averageScore, pointsLost, pointsWon } = playerStats(
      player,
      buildHands([3, 3], [2, 1], [1, 1]),
      SETTINGS,
    );

    expect([pointsWon, pointsLost]).toEqual([40, -10]);
    expect(averageScore).toBe(10);
  });

  it('finds the best and the worst hand, the earliest on a tie', () => {
    const { bestHand, worstHand } = playerStats(
      player,
      buildHands([1, 1], [2, 2], [2, 2], [1, 0], [0, 1]),
      SETTINGS,
    );

    expect(bestHand?.hand.index).toBe(1);
    expect(worstHand?.hand.index).toBe(3);
  });

  it('counts the hits in a row, zero included', () => {
    const { currentStreak, longestStreak } = playerStats(
      player,
      buildHands([1, 1], [0, 0], [2, 2], [2, 1], [1, 1]),
      SETTINGS,
    );

    expect([longestStreak, currentStreak]).toEqual([3, 1]);
  });

  it('counts how often each bid was hit, from the lowest', () => {
    const { bids } = playerStats(player, buildHands([2, 1], [0, 0], [2, 2]), SETTINGS);

    expect(bids).toEqual([
      { bid: 0, hits: 1, times: 1 },
      { bid: 2, hits: 1, times: 2 },
    ]);
  });

  describe('when a hit zero bid scores', () => {
    it.each([
      [5, 5, 0],
      [-10, 0, -10],
    ])('counts its %i points', (zeroBidPoints, pointsWon, pointsLost) => {
      const stats = playerStats(player, buildHands([0, 0]), { zeroBidPoints, zeroBidScores: true });

      expect(stats).toMatchObject({ pointsLost, pointsWon, totalScore: zeroBidPoints });
      expect(stats.outcomes.zeroHit).toBe(1);
    });
  });

  describe('with a starting score', () => {
    it('adds it to the totals, not to the points won', () => {
      const late = buildPlayer({ id: 'p1', lateJoiner: true, startingScore: 30 });
      const stats = playerStats(late, buildHands([1, 1]), SETTINGS);

      expect(stats).toMatchObject({ pointsWon: 10, totalScore: 40 });
      expect(stats.hands[0]?.totalScore).toBe(40);
    });
  });

  describe('when the player was not dealt into a hand', () => {
    it('leaves the hand out', () => {
      const other = buildHand({ bids: [1], closedAt: CLOSED, players: ['p2'], tricksWon: [1] });

      expect(playerStats(player, [other], SETTINGS).hands).toEqual([]);
    });
  });

  describe('when a hand is still open', () => {
    it('leaves the hand out', () => {
      const [hand] = buildHands([1, 1]);

      expect(playerStats(player, [{ ...hand!, closedAt: null }], SETTINGS).hands).toEqual([]);
    });
  });

  describe('without any hand', () => {
    it('has no rates, average, best or worst hand', () => {
      expect(playerStats(player, [], SETTINGS)).toMatchObject({
        averageScore: null,
        bestHand: null,
        bids: [],
        hitRate: null,
        missRate: null,
        totalScore: 0,
        worstHand: null,
      });
    });
  });
});
