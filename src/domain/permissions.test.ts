import { describe, expect, it } from 'vitest';

import { buildHand, buildMatch, buildPlayer } from '~/test/factories';

import {
  canJoin,
  canManage,
  canPlaceOwnBid,
  canReportOwnTricks,
  isOwner,
  isSpectator,
} from './permissions';

const players = [
  buildPlayer({ seat: 1, id: 'u1', kind: 'user' }),
  buildPlayer({ seat: 2, id: 'g2' }),
];

describe('isOwner', () => {
  it('is true for the owner', () => {
    expect(isOwner(buildMatch(), 'owner-uid')).toBe(true);
  });

  it('is false for anyone else, and when signed out', () => {
    expect(isOwner(buildMatch(), 'u1')).toBe(false);
    expect(isOwner(buildMatch(), null)).toBe(false);
  });
});

describe('isSpectator', () => {
  const match = buildMatch({ players });

  it('is true for anyone who neither owns the match nor plays in it', () => {
    expect(isSpectator(match, 'u9')).toBe(true);
    expect(isSpectator(match, null)).toBe(true);
  });

  it('is false for a player', () => {
    expect(isSpectator(match, 'u1')).toBe(false);
  });

  it('is true for a player who left', () => {
    const left = buildPlayer({ seat: 1, id: 'u1', kind: 'user', active: false });

    expect(isSpectator(buildMatch({ players: [left] }), 'u1')).toBe(true);
  });

  it('is false for the owner, even when they do not play', () => {
    expect(isSpectator(match, 'owner-uid')).toBe(false);
  });
});

describe('canManage', () => {
  it('lets the owner manage an open match', () => {
    expect(canManage(buildMatch({ status: 'bidding' }), 'owner-uid')).toBe(true);
  });

  it('does not let another user manage an open match', () => {
    expect(canManage(buildMatch({ status: 'bidding' }), 'u1')).toBe(false);
  });

  it('does not let a signed-out visitor manage an open match', () => {
    expect(canManage(buildMatch({ status: 'bidding' }), null)).toBe(false);
  });

  describe('when the match is closed', () => {
    it('lets no one manage it', () => {
      expect(canManage(buildMatch({ status: 'closed' }), 'owner-uid')).toBe(false);
    });
  });
});

describe('canJoin', () => {
  it('lets a signed-in user join while players are joining', () => {
    expect(canJoin(buildMatch({ status: 'players joining', players }), 'new-user')).toBe(true);
  });

  it('does not let a player join twice', () => {
    expect(canJoin(buildMatch({ status: 'players joining', players }), 'u1')).toBe(false);
  });

  it('lets a user who was removed join again', () => {
    const removed = [...players, buildPlayer({ seat: 3, id: 'u3', kind: 'user', active: false })];

    expect(canJoin(buildMatch({ status: 'players joining', players: removed }), 'u3')).toBe(true);
  });

  it('does not let a user who was removed come back while a hand is in progress', () => {
    const removed = [...players, buildPlayer({ seat: 3, id: 'u3', kind: 'user', active: false })];
    const match = buildMatch({ status: 'players joining', players: removed, currentHandId: 'h1' });

    expect(canJoin(match, 'u3')).toBe(false);
  });

  it('does not let anyone join after the match started', () => {
    expect(canJoin(buildMatch({ status: 'awaiting', players }), 'new-user')).toBe(false);
  });

  it('does not let a signed-out visitor join', () => {
    expect(canJoin(buildMatch({ status: 'players joining', players }), null)).toBe(false);
  });
});

describe('canPlaceOwnBid', () => {
  const match = buildMatch({ status: 'bidding', players, currentHandId: 'hand-0' });
  const hand = buildHand({ players: ['u1', 'g2'], playerTurn: 'u1' });

  it('lets the player whose turn it is bid', () => {
    expect(canPlaceOwnBid(match, hand, 'u1')).toBe(true);
  });

  it('does not let a player bid out of turn', () => {
    expect(canPlaceOwnBid(match, { ...hand, playerTurn: 'g2' }, 'u1')).toBe(false);
  });

  describe('once the player has bid', () => {
    it('locks the bid', () => {
      expect(
        canPlaceOwnBid(
          match,
          buildHand({ players: ['u1', 'g2'], playerTurn: 'u1', bids: [1] }),
          'u1',
        ),
      ).toBe(false);
    });
  });

  it('does not let a player bid outside the bidding phase', () => {
    expect(canPlaceOwnBid({ ...match, status: 'playing' }, hand, 'u1')).toBe(false);
  });
});

describe('canReportOwnTricks', () => {
  const match = buildMatch({ status: 'scoring', players, currentHandId: 'hand-0' });

  it('lets a player in the hand report while scoring', () => {
    expect(canReportOwnTricks(match, buildHand({ players: ['u1', 'g2'] }), 'u1')).toBe(true);
  });

  it('locks the result once reported', () => {
    expect(
      canReportOwnTricks(match, buildHand({ players: ['u1', 'g2'], tricksWon: [2] }), 'u1'),
    ).toBe(false);
  });

  it('does not let a player outside the hand report', () => {
    expect(canReportOwnTricks(match, buildHand({ players: ['g2'] }), 'u1')).toBe(false);
  });

  it('does not let a player who left report', () => {
    const left = buildMatch({
      status: 'scoring',
      players: [{ ...players[0]!, active: false }, players[1]!],
      currentHandId: 'hand-0',
    });

    expect(canReportOwnTricks(left, buildHand({ players: ['u1', 'g2'] }), 'u1')).toBe(false);
  });
});
