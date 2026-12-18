import { describe, expect, it } from 'vitest';

import { buildHand } from '~/test/factories';

import {
  allBidsPlaced,
  allowedBids,
  biddingOrder,
  bidsProblem,
  bidSum,
  forcedBids,
  isLastToBid,
  isValidBid,
  nextPlayerTurn,
} from './bidding';

const free = { bidSumRule: 'free' } as const;
const mustEqual = { bidSumRule: 'mustEqual' } as const;
const mustNotEqual = { bidSumRule: 'mustNotEqual' } as const;

describe('isValidBid', () => {
  const hand = buildHand({ cardsPerHand: 3 });

  it('accepts whole numbers from 0 to the cards per hand', () => {
    expect([0, 1, 2, 3].every((bid) => isValidBid(hand, bid))).toBe(true);
  });

  it('rejects negative, fractional and too high bids', () => {
    expect([-1, 1.5, 4].some((bid) => isValidBid(hand, bid))).toBe(false);
  });
});

describe('biddingOrder', () => {
  it('starts at the lead player and goes clockwise', () => {
    expect(biddingOrder(buildHand({ players: ['a', 'b', 'c', 'd'], leadPlayer: 'c' }))).toEqual([
      'c',
      'd',
      'a',
      'b',
    ]);
  });

  describe('when the lead player is not in the hand', () => {
    it('keeps the seat order', () => {
      expect(biddingOrder(buildHand({ players: ['a', 'b'], leadPlayer: 'z' }))).toEqual(['a', 'b']);
    });
  });
});

describe('bidSum', () => {
  it('adds the submitted bids', () => {
    expect(bidSum(buildHand({ bids: [1, null, 2] }))).toBe(3);
  });

  it('leaves out the given player', () => {
    expect(bidSum(buildHand({ bids: [1, null, 2] }), 'p3')).toBe(1);
  });
});

describe('allBidsPlaced', () => {
  it('is true when every player has bid, zero included', () => {
    expect(allBidsPlaced(buildHand({ bids: [0, 0, 1] }))).toBe(true);
  });

  it('is false while a bid is missing', () => {
    expect(allBidsPlaced(buildHand({ bids: [0, null, 1] }))).toBe(false);
  });
});

describe('nextPlayerTurn', () => {
  it('passes the turn to the next player in bidding order', () => {
    const hand = buildHand({ players: ['a', 'b', 'c'], leadPlayer: 'b', bids: [null, 1, null] });

    expect(nextPlayerTurn(hand, 'b')).toBe('c');
  });

  it('wraps around the table', () => {
    const hand = buildHand({ players: ['a', 'b', 'c'], leadPlayer: 'b', bids: [null, 1, 2] });

    expect(nextPlayerTurn(hand, 'c')).toBe('a');
  });

  it('skips players who already bid', () => {
    const hand = buildHand({
      players: ['a', 'b', 'c', 'd'],
      leadPlayer: 'a',
      bids: [1, 0, 2, null],
    });

    expect(nextPlayerTurn(hand, 'a')).toBe('d');
  });

  describe('when every player has bid', () => {
    it('returns null', () => {
      expect(nextPlayerTurn(buildHand({ bids: [1, 1, 1] }), 'p3')).toBeNull();
    });
  });
});

describe('isLastToBid', () => {
  it('is true when everyone else has bid', () => {
    expect(isLastToBid(buildHand({ bids: [1, null, 0] }), 'p2')).toBe(true);
  });

  it('is false while someone else still has to bid', () => {
    expect(isLastToBid(buildHand({ bids: [1, null, null] }), 'p2')).toBe(false);
  });
});

describe('allowedBids', () => {
  describe('with the free rule', () => {
    it('allows every bid from zero to the cards per hand', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 3, bids: [3, 3] }), free, 'p3')).toEqual([
        0, 1, 2, 3,
      ]);
    });

    it('allows only zero and one in a one-card hand', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 1 }), free, 'p1')).toEqual([0, 1]);
    });
  });

  describe('with mustEqual', () => {
    it('keeps earlier bids from adding up to more than the tricks', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 3, bids: [2] }), mustEqual, 'p2')).toEqual([
        0, 1,
      ]);
    });

    it('forces the last player to bid the difference', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 3, bids: [1, 1] }), mustEqual, 'p3')).toEqual([
        1,
      ]);
    });

    it('forces zero when earlier bids already add up to the tricks', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 3, bids: [2, 1] }), mustEqual, 'p3')).toEqual([
        0,
      ]);
    });

    describe('when earlier bids already exceed the tricks', () => {
      it('allows no bid, so the owner has to correct one', () => {
        expect(allowedBids(buildHand({ cardsPerHand: 3, bids: [3, 1] }), mustEqual, 'p3')).toEqual(
          [],
        );
      });
    });
  });

  describe('with mustNotEqual', () => {
    it('lets players before the last bid freely', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 2, bids: [1] }), mustNotEqual, 'p2')).toEqual([
        0, 1, 2,
      ]);
    });

    it('keeps the last player from making the sum equal the tricks', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 3, bids: [1, 1] }), mustNotEqual, 'p3')).toEqual(
        [0, 2, 3],
      );
    });

    it('allows every bid when the sum is already above the tricks', () => {
      expect(allowedBids(buildHand({ cardsPerHand: 2, bids: [2, 1] }), mustNotEqual, 'p3')).toEqual(
        [0, 1, 2],
      );
    });
  });
});

describe('bidsProblem', () => {
  describe('while a bid is missing', () => {
    it('returns missingBids', () => {
      expect(bidsProblem(buildHand({ bids: [1, null, 1] }), free)).toBe('missingBids');
    });
  });

  describe('with the free rule', () => {
    it('returns null once everyone has bid', () => {
      expect(bidsProblem(buildHand({ cardsPerHand: 3, bids: [3, 3, 3] }), free)).toBeNull();
    });
  });

  describe('with mustEqual', () => {
    it('returns sumMustEqual when the bids do not add up to the tricks', () => {
      expect(bidsProblem(buildHand({ cardsPerHand: 3, bids: [1, 1, 0] }), mustEqual)).toBe(
        'sumMustEqual',
      );
    });

    it('returns null when they do', () => {
      expect(bidsProblem(buildHand({ cardsPerHand: 3, bids: [1, 1, 1] }), mustEqual)).toBeNull();
    });
  });

  describe('with mustNotEqual', () => {
    it('returns sumMustNotEqual when the bids add up to the tricks', () => {
      expect(bidsProblem(buildHand({ cardsPerHand: 3, bids: [1, 1, 1] }), mustNotEqual)).toBe(
        'sumMustNotEqual',
      );
    });

    it('returns null when they do not', () => {
      expect(bidsProblem(buildHand({ cardsPerHand: 3, bids: [1, 1, 0] }), mustNotEqual)).toBeNull();
    });
  });
});

describe('forcedBids', () => {
  function hand(bids: Array<null | number>, cardsPerHand = 3) {
    return buildHand({ cardsPerHand, bids });
  }

  it('forces nothing while more than one player is left with tricks to bid', () => {
    expect(forcedBids(hand([1, null, null]), mustEqual)).toEqual({});
  });

  it('forces the difference on the last player', () => {
    expect(forcedBids(hand([1, 1, null]), mustEqual)).toEqual({ p3: 1 });
  });

  it('forces zero on everyone left once the bids reach the tricks', () => {
    expect(forcedBids(hand([3, null, null]), mustEqual)).toEqual({ p2: 0, p3: 0 });
  });

  it('forces nothing once everyone has bid', () => {
    expect(forcedBids(hand([1, 1, 1]), mustEqual)).toEqual({});
  });

  it('forces nothing when the bidder already has tricks recorded', () => {
    const recorded = buildHand({ cardsPerHand: 3, bids: [1, 1, null], tricksWon: [1, null, null] });

    expect(forcedBids(recorded, mustEqual)).toEqual({});
  });

  it('forces nothing on a player whose tricks were recorded before their bid', () => {
    const recorded = buildHand({ cardsPerHand: 3, bids: [1, 1, null], tricksWon: [null, null, 1] });

    expect(forcedBids(recorded, mustEqual)).toEqual({});
  });

  it.each(['free', 'mustNotEqual'] as const)('forces nothing under %s', (rule) => {
    expect(forcedBids(hand([1, 1, null]), { bidSumRule: rule })).toEqual({});
  });
});
