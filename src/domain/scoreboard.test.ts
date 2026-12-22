import { describe, expect, it } from 'vitest';

import { buildHand, buildPlayer, buildPlayers } from '~/test/factories';

import { closedHands, scoreboard, scoreboardPlayers } from './scoreboard';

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

  it('gives tied players the same rank', () => {
    expect(scoreboard(players, hands, settings).map((row) => row.rank)).toEqual([1, 2, 2]);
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
