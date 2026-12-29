import { describe, expect, it } from 'vitest';

import { buildHand, buildPlayer, buildPlayers } from '~/test/factories';

import { handStats, neighborHands } from './handStats';

const SETTINGS = { zeroBidPoints: 5, zeroBidScores: false };
const DEALT = new Date('2026-12-15T21:00:00Z');
const CLOSED = new Date('2026-12-15T21:12:20Z');
const PLAYERS = buildPlayers(3);

// p1 +10, p2 0, p3 −10.
const FIRST = buildHand({
  bids: [1, 0, 1],
  cardsPerHand: 1,
  closedAt: CLOSED,
  createdAt: DEALT,
  tricksWon: [1, 0, 0],
});
// p1 −20, p2 0, p3 +20.
const SECOND = buildHand({
  bids: [2, 0, 2],
  cardsPerHand: 2,
  closedAt: CLOSED,
  index: 1,
  tricksWon: [0, 0, 2],
});
// p1 −30, p2 +30, p3 0.
const THIRD = buildHand({ bids: [3, 3, 0], closedAt: CLOSED, index: 2, tricksWon: [0, 3, 0] });

const statsOf = (hand = SECOND, hands = [FIRST, SECOND, THIRD], players = PLAYERS) =>
  handStats(hand, hands, players, SETTINGS);

describe('handStats', () => {
  it("lists each player's bid, tricks won, outcome and score, in seat order", () => {
    expect(statsOf(FIRST).results).toMatchObject([
      { bid: 1, outcome: 'hit', player: { id: 'p1' }, score: 10, tricksWon: 1 },
      { bid: 0, outcome: 'zeroHit', player: { id: 'p2' }, score: 0, tricksWon: 0 },
      { bid: 1, outcome: 'missed', player: { id: 'p3' }, score: -10, tricksWon: 0 },
    ]);
  });

  it('counts the outcomes and the points won and lost', () => {
    expect(statsOf()).toMatchObject({
      averageScore: 0,
      bidSum: 4,
      missedOver: 0,
      missedUnder: 1,
      outcomes: { hit: 1, missed: 1, zeroHit: 1 },
      pointsLost: -20,
      pointsWon: 20,
    });
  });

  it('counts who won more tricks than they bid', () => {
    const hand = buildHand({ bids: [0, 1, 1], closedAt: CLOSED, tricksWon: [1, 1, 1] });

    expect(statsOf(hand, [hand])).toMatchObject({ missedOver: 1, missedUnder: 0 });
  });

  it('compares the hit rate of the hand with the one of the whole match', () => {
    const hand = buildHand({ bids: [1, 1, 1], closedAt: CLOSED, index: 1, tricksWon: [1, 1, 1] });
    const stats = statsOf(hand, [FIRST, hand]);

    expect(stats.hitRate).toBe(1);
    expect(stats.matchHitRate).toBeCloseTo(5 / 6);
  });

  it('ranks the players as they were right before and right after the hand', () => {
    expect(
      statsOf().results.map(({ previousRank, rank, totalScore }) => [
        previousRank,
        rank,
        totalScore,
      ]),
    ).toEqual([
      [1, 3, -10],
      [2, 2, 0],
      [3, 1, 10],
    ]);
  });

  it('scores a hit zero bid when the match does', () => {
    const { results } = handStats(FIRST, [FIRST], PLAYERS, { ...SETTINGS, zeroBidScores: true });

    expect(results[1]?.score).toBe(5);
  });

  it('measures the time from the deal to the close in whole minutes', () => {
    expect(statsOf(FIRST).durationMinutes).toBe(12);
  });

  describe("when it is a player's first hand", () => {
    it('has no rank before it, and counts their starting score', () => {
      const late = buildPlayer({ lateJoiner: true, seat: 4, startingScore: 30 });
      const hand = buildHand({
        bids: [0, 0, 0, 1],
        closedAt: CLOSED,
        index: 1,
        players: ['p1', 'p2', 'p3', 'p4'],
        tricksWon: [0, 0, 0, 1],
      });
      const { results } = statsOf(hand, [FIRST, hand], [...PLAYERS, late]);

      expect(results[3]).toMatchObject({ previousRank: null, rank: 1, totalScore: 40 });
      expect(results[0]?.previousRank).not.toBeNull();
    });
  });

  describe('when someone was not dealt into the hand', () => {
    it('leaves them out of the results and of the ranks', () => {
      const hand = buildHand({
        bids: [0, 1],
        closedAt: CLOSED,
        index: 1,
        players: ['p2', 'p3'],
        tricksWon: [0, 1],
      });

      expect(
        statsOf(hand, [FIRST, hand]).results.map(({ player, rank }) => [player.id, rank]),
      ).toEqual([
        ['p2', 1],
        ['p3', 2],
      ]);
    });
  });

  describe('without results', () => {
    it('has no rates, average or duration', () => {
      const hand = buildHand();

      expect(statsOf(hand, [hand])).toMatchObject({
        averageScore: null,
        durationMinutes: null,
        hitRate: null,
        matchHitRate: null,
        results: [],
      });
    });
  });
});

describe('neighborHands', () => {
  it('returns the closed hands around one', () => {
    expect(neighborHands(SECOND, [THIRD, FIRST, SECOND])).toEqual({ next: THIRD, previous: FIRST });
  });

  it('returns null at each end, leaving out a hand in progress', () => {
    expect(neighborHands(FIRST, [FIRST, buildHand({ index: 1 })])).toEqual({
      next: null,
      previous: null,
    });
  });

  it('returns nothing around a hand that is not closed', () => {
    const open = buildHand({ index: 1 });

    expect(neighborHands(open, [FIRST, open])).toEqual({ next: null, previous: null });
  });
});
