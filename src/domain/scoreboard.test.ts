import { describe, expect, it } from 'vitest';

import { buildHand, buildPlayer, buildPlayers } from '~/test/factories';

import { closedHands, podium, scoreboard, scoreboardPlayers } from './scoreboard';
import { type Hand } from './types';

const closedAt = new Date('2026-12-15T21:00:00Z');
const settings = { zeroBidScores: false, zeroBidPoints: 5 };

describe('closedHands', () => {
  it('keeps closed hands in play order', () => {
    const hands = [
      buildHand({ index: 1, closedAt }),
      buildHand({ index: 2 }),
      buildHand({ index: 0, closedAt }),
    ];

    expect(closedHands(hands).map((hand) => hand.index)).toEqual([0, 1]);
  });
});

describe('scoreboard', () => {
  const players = buildPlayers(3);
  const hands = [
    buildHand({ index: 0, cardsPerHand: 1, closedAt, bids: [1, 0, 0], tricksWon: [1, 0, 0] }),
    buildHand({ index: 1, cardsPerHand: 2, closedAt, bids: [2, 1, 0], tricksWon: [0, 1, 1] }),
  ];

  it('adds the hand scores of each player', () => {
    const totals = Object.fromEntries(
      scoreboard(players, hands, settings).map((row) => [row.player.id, row.totalScore]),
    );

    expect(totals).toEqual({ p1: -10, p2: 10, p3: -10 });
  });

  it('sorts by total score', () => {
    expect(scoreboard(players, hands, settings).map((row) => row.player.id)).toEqual([
      'p2',
      'p1',
      'p3',
    ]);
  });

  it('ranks players from 1, in order', () => {
    expect(scoreboard(players, hands, settings).map((row) => row.rank)).toEqual([1, 2, 3]);
  });

  it('counts the bids hit', () => {
    const p2 = scoreboard(players, hands, settings).find((row) => row.player.id === 'p2');

    expect(p2?.bidsHit).toBe(2);
  });

  it('ignores the hand in progress', () => {
    const open = buildHand({ index: 2, bids: [1, 1, 1], tricksWon: [1, 1, 1] });

    expect(scoreboard(players, [...hands, open], settings)[0]?.totalScore).toBe(10);
  });

  describe('with a late joiner', () => {
    it('starts from their starting score and skips hands they were not dealt in', () => {
      const lateJoiner = buildPlayer({ id: 'late', seat: 4, startingScore: -15 });
      const row = scoreboard([...players, lateJoiner], hands, settings).find(
        (entry) => entry.player.id === 'late',
      );

      expect(row).toMatchObject({ totalScore: -15, handsPlayed: 0 });
      expect(row?.handScores).toEqual({ 'hand-0': null, 'hand-1': null });
    });
  });

  describe('with zeroBidScores', () => {
    it('scores hit zero bids', () => {
      const rows = scoreboard(players, hands, { zeroBidScores: true, zeroBidPoints: 5 });

      expect(rows.find((row) => row.player.id === 'p2')?.totalScore).toBe(15);
    });
  });
});

describe('scoreboard with equal total scores', () => {
  function ranks(hands: Hand[], players = buildPlayers(2)): Array<[string, number]> {
    return scoreboard(players, hands, settings).map((row) => [row.player.id, row.rank]);
  }

  // `p1` always sits first, so a win of `p2` comes from the criterion alone.
  const both = ['p1', 'p2'];

  it('puts the player with more hands played ahead, over every other criterion', () => {
    // Both total −20. The late joiner is ahead in the other three criteria.
    const late = buildPlayer({ id: 'late', seat: 1, startingScore: -50 });
    const hands = [
      buildHand({ index: 0, closedAt, players: ['p2'], bids: [0], tricksWon: [1] }),
      buildHand({ index: 1, closedAt, players: ['late', 'p2'], bids: [3, 0], tricksWon: [3, 1] }),
    ];

    expect(ranks(hands, [late, buildPlayer({ seat: 2 })])).toEqual([
      ['p2', 1],
      ['late', 2],
    ]);
  });

  describe('with the same number of hands played', () => {
    it('puts the player with more hands of zero points or more ahead', () => {
      // Both total −10: p1 with 1 such hand of 3, p2 with 2.
      const hands = [
        buildHand({ index: 0, closedAt, players: both, bids: [3, 0], tricksWon: [3, 0] }),
        buildHand({ index: 1, closedAt, players: both, bids: [3, 0], tricksWon: [1, 0] }),
        buildHand({ index: 2, closedAt, players: both, bids: [3, 0], tricksWon: [1, 1] }),
      ];

      expect(ranks(hands)).toEqual([
        ['p2', 1],
        ['p1', 2],
      ]);
    });

    it('does not count a hit zero bid that loses points', () => {
      const hands = [
        buildHand({ index: 0, closedAt, players: both, bids: [0, 1], tricksWon: [0, 1] }),
      ];
      const rows = scoreboard(buildPlayers(2), hands, { zeroBidScores: true, zeroBidPoints: -5 });

      expect(rows.map((row) => [row.player.id, row.handsWithoutLoss])).toEqual([
        ['p2', 1],
        ['p1', 0],
      ]);
    });
  });

  describe('with as many hands of zero points or more', () => {
    it('puts the player with the higher sum of bids ahead', () => {
      // Both miss by one: p1 bids 0 and wins 1, p2 bids 2 and wins 1.
      const hands = [
        buildHand({ index: 0, closedAt, players: both, bids: [0, 2], tricksWon: [1, 1] }),
      ];

      expect(ranks(hands)).toEqual([
        ['p2', 1],
        ['p1', 2],
      ]);
    });
  });

  describe('with the same sum of bids', () => {
    it('puts the player with more tricks won ahead', () => {
      const hands = [
        buildHand({ index: 0, closedAt, players: both, bids: [1, 1], tricksWon: [0, 2] }),
      ];

      expect(ranks(hands)).toEqual([
        ['p2', 1],
        ['p1', 2],
      ]);
    });
  });

  describe('with every criterion equal', () => {
    const players = buildPlayers(3);

    it('gives the players the same rank, in seat order, and the next one to the player after them', () => {
      const hands = [buildHand({ index: 0, closedAt, bids: [0, 1, 1], tricksWon: [1, 1, 1] })];

      expect(ranks(hands, players)).toEqual([
        ['p2', 1],
        ['p3', 1],
        ['p1', 2],
      ]);
    });
  });

  it('never puts a criterion over the total score', () => {
    const late = buildPlayer({ id: 'late', seat: 2, startingScore: 10 });
    const hands = [buildHand({ index: 0, closedAt, players: ['p1'], bids: [0], tricksWon: [0] })];

    expect(ranks(hands, [buildPlayer(), late])).toEqual([
      ['late', 1],
      ['p1', 2],
    ]);
  });
});

describe('podium', () => {
  /**
   * The players on each place, when `scores` are the totals by seat.
   */
  function places(...scores: number[]): Array<[number, string[]]> {
    const players = scores.map((startingScore, index) =>
      buildPlayer({ seat: index + 1, startingScore }),
    );

    return podium(scoreboard(players, [], settings)).map(({ rank, rows }) => [
      rank,
      rows.map((row) => row.player.id),
    ]);
  }

  it('has one player on each of the first three places', () => {
    expect(places(40, 30, 20, 10)).toEqual([
      [1, ['p1']],
      [2, ['p2']],
      [3, ['p3']],
    ]);
  });

  describe('with a tie in the first place', () => {
    it('gives the next places to who comes after it', () => {
      expect(places(40, 40, 20, 10)).toEqual([
        [1, ['p1', 'p2']],
        [2, ['p3']],
        [3, ['p4']],
      ]);
    });
  });

  describe('with a tie in the second place', () => {
    it('keeps everyone tied and gives the third place to who comes next', () => {
      expect(places(40, 30, 30, 30, 10)).toEqual([
        [1, ['p1']],
        [2, ['p2', 'p3', 'p4']],
        [3, ['p5']],
      ]);
    });

    it('leaves out the third place when nobody comes next', () => {
      expect(places(40, 30, 30)).toEqual([
        [1, ['p1']],
        [2, ['p2', 'p3']],
      ]);
    });
  });

  describe('with a tie in the third place', () => {
    it('keeps everyone tied', () => {
      expect(places(40, 30, 20, 20, 10)).toEqual([
        [1, ['p1']],
        [2, ['p2']],
        [3, ['p3', 'p4']],
      ]);
    });
  });

  describe('without players', () => {
    it('is empty', () => {
      expect(places()).toEqual([]);
    });
  });
});

describe('scoreboardPlayers', () => {
  const [ana, bia, gil] = buildPlayers(3);
  const gone = { ...gil!, active: false };

  it('lists the players at the table', () => {
    expect(scoreboardPlayers([ana!, bia!], [])).toEqual([ana, bia]);
  });

  it('keeps a player who left after being dealt into the open hand', () => {
    const open = buildHand({ index: 0, cardsPerHand: 1, bids: [null, null, null] });

    expect(scoreboardPlayers([ana!, bia!, gone], [open])).toContain(gone);
  });

  it('keeps a player who left after playing a closed hand', () => {
    const closed = buildHand({
      index: 0,
      cardsPerHand: 1,
      bids: [0, 0, 1],
      tricksWon: [0, 0, 1],
      closedAt: new Date(0),
    });

    expect(scoreboardPlayers([ana!, bia!, gone], [closed])).toContain(gone);
  });

  it('leaves out a player who left without being dealt in', () => {
    expect(scoreboardPlayers([ana!, bia!, gone], [])).not.toContain(gone);
  });

  describe('without includeInactive', () => {
    it('leaves out a player who left after playing a hand', () => {
      const closed = buildHand({
        index: 0,
        cardsPerHand: 1,
        bids: [0, 0, 1],
        tricksWon: [0, 0, 1],
        closedAt: new Date(0),
      });

      expect(scoreboardPlayers([ana!, bia!, gone], [closed], { includeInactive: false })).toEqual([
        ana,
        bia,
      ]);
    });
  });
});
