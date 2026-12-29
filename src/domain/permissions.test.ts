import { describe, expect, it } from 'vitest';

import { type Match, MatchStatus } from '~/domain/types';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';

import {
  canDelete,
  canJoin,
  canManage,
  canPlaceOwnBid,
  canReopen,
  canReportOwnTricks,
  canSeeMatchCode,
  canSeeTable,
  isAtTable,
  isInProgress,
  isOwner,
  needsSingleInstance,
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

describe('isAtTable', () => {
  it('is true for the owner, playing or not', () => {
    expect(isAtTable(buildMatch({ players }), 'owner-uid')).toBe(true);
  });

  it('is true for a player at the table', () => {
    expect(isAtTable(buildMatch({ players }), 'u1')).toBe(true);
  });

  it('is false for a player who left', () => {
    const left = [buildPlayer({ seat: 1, id: 'u1', kind: 'user', active: false })];

    expect(isAtTable(buildMatch({ players: left }), 'u1')).toBe(false);
  });

  it('is false for anyone else, and when signed out', () => {
    expect(isAtTable(buildMatch({ players }), 'new-user')).toBe(false);
    expect(isAtTable(buildMatch({ players }), null)).toBe(false);
  });
});

describe('needsSingleInstance', () => {
  it('is true for the owner and the players at the table', () => {
    expect(needsSingleInstance(buildMatch({ players }), 'owner-uid')).toBe(true);
    expect(needsSingleInstance(buildMatch({ players }), 'u1')).toBe(true);
  });

  it('is false for who only follows the match', () => {
    expect(needsSingleInstance(buildMatch({ players }), 'new-user')).toBe(false);
    expect(needsSingleInstance(buildMatch({ players }), null)).toBe(false);
  });

  describe('when the match is closed', () => {
    it('is false for everyone', () => {
      expect(needsSingleInstance(buildMatch({ players, status: 'closed' }), 'u1')).toBe(false);
    });
  });
});

describe('canSeeTable', () => {
  const hand = buildHand();
  const inHand = (status: MatchStatus): Match =>
    buildMatch({ currentHandId: hand.id, players, status });

  it.each(Object.values(MatchStatus))('shows it to whoever is at the table in %s', (status) => {
    expect(canSeeTable(inHand(status), hand, 'u1')).toBe(true);
    expect(canSeeTable(inHand(status), hand, 'owner-uid')).toBe(true);
  });

  it.each([
    MatchStatus.PLAYERS_JOINING,
    MatchStatus.BIDDING,
    MatchStatus.PLAYING,
    MatchStatus.CLOSED,
  ])('shows it to everyone else in %s', (status) => {
    expect(canSeeTable(inHand(status), hand, 'new-user')).toBe(true);
    expect(canSeeTable(inHand(status), hand, null)).toBe(true);
  });

  it.each([MatchStatus.AWAITING, MatchStatus.SCORING])(
    'hides it from everyone else in %s',
    (status) => {
      expect(canSeeTable(inHand(status), hand, 'new-user')).toBe(false);
      expect(canSeeTable(inHand(status), hand, null)).toBe(false);
    },
  );

  describe('when the hand in progress has not arrived yet', () => {
    it.each([MatchStatus.BIDDING, MatchStatus.PLAYING])(
      'hides it from everyone else in %s',
      (status) => {
        expect(canSeeTable(inHand(status), null, null)).toBe(false);
      },
    );
  });
});

describe('canSeeMatchCode', () => {
  it('lets the owner see it, playing or not', () => {
    expect(canSeeMatchCode(buildMatch({ players }), 'owner-uid')).toBe(true);
  });

  it('lets a player at the table see it', () => {
    expect(canSeeMatchCode(buildMatch({ players }), 'u1')).toBe(true);
  });

  it('hides it from a player who left', () => {
    const left = [buildPlayer({ seat: 1, id: 'u1', kind: 'user', active: false })];

    expect(canSeeMatchCode(buildMatch({ players: left }), 'u1')).toBe(false);
  });

  it('hides it from anyone else, and when signed out', () => {
    expect(canSeeMatchCode(buildMatch({ players }), 'new-user')).toBe(false);
    expect(canSeeMatchCode(buildMatch({ players }), null)).toBe(false);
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

describe('canReopen', () => {
  const closed = { status: 'closed', handsPlayed: 0 } as const;

  it('lets the owner reopen a match closed before any hand was', () => {
    expect(canReopen(buildMatch(closed), 'owner-uid')).toBe(true);
  });

  it('lets nobody else', () => {
    expect(canReopen(buildMatch(closed), 'u1')).toBe(false);
  });

  it('refuses once a hand was closed', () => {
    expect(canReopen(buildMatch({ ...closed, handsPlayed: 1 }), 'owner-uid')).toBe(false);
  });

  it('refuses while the match is not closed', () => {
    expect(canReopen(buildMatch({ ...closed, status: 'awaiting' }), 'owner-uid')).toBe(false);
  });
});

describe('canDelete', () => {
  it('lets the owner delete a closed match, with or without results', () => {
    expect(canDelete(buildMatch({ status: 'closed', handsPlayed: 0 }), 'owner-uid')).toBe(true);
    expect(canDelete(buildMatch({ status: 'closed', handsPlayed: 3 }), 'owner-uid')).toBe(true);
  });

  it('lets nobody else', () => {
    expect(canDelete(buildMatch({ status: 'closed' }), 'u1')).toBe(false);
    expect(canDelete(buildMatch({ status: 'closed' }), null)).toBe(false);
  });

  it('refuses while the match is not closed', () => {
    expect(canDelete(buildMatch({ status: 'awaiting' }), 'owner-uid')).toBe(false);
  });
});

describe('isInProgress', () => {
  it.each(['awaiting', 'bidding', 'playing', 'scoring'] as const)(
    'is true while the match is %s',
    (status) => {
      expect(isInProgress(buildMatch({ status }))).toBe(true);
    },
  );

  it('is false before the match starts', () => {
    expect(isInProgress(buildMatch({ status: 'players joining' }))).toBe(false);
  });

  it('is true while the match receives players between hands', () => {
    expect(isInProgress(buildMatch({ status: 'players joining', handsPlayed: 1 }))).toBe(true);
  });

  it('is true while the match receives players with a hand dealt', () => {
    expect(isInProgress(buildMatch({ status: 'players joining', currentHandId: 'hand-0' }))).toBe(
      true,
    );
  });

  it('is false once the match is closed', () => {
    expect(isInProgress(buildMatch({ status: 'closed', handsPlayed: 3 }))).toBe(false);
  });
});
