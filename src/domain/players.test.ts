import { describe, expect, it } from 'vitest';

import { buildHand, buildMatch, buildPlayer, buildPlayers } from '~/test/factories';

import {
  activePlayers,
  canBringBackPlayers,
  canChooseAvatar,
  canEditStartingScore,
  canRemovePlayers,
  hasRoomForPlayer,
  isLateJoin,
  movePlayer,
  nextLeadPlayer,
  playerOfUser,
} from './players';
import { type MatchPlayer, MatchStatus } from './types';

describe('activePlayers', () => {
  it('leaves out players who left and sorts by seat', () => {
    const players = [
      buildPlayer({ seat: 3 }),
      buildPlayer({ seat: 1, active: false }),
      buildPlayer({ seat: 2 }),
    ];

    expect(activePlayers(players).map((player) => player.seat)).toEqual([2, 3]);
  });
});

describe('canRemovePlayers', () => {
  it('is true between hands', () => {
    expect(canRemovePlayers({ currentHandId: null })).toBe(true);
  });

  it('is false while a hand is dealt', () => {
    expect(canRemovePlayers({ currentHandId: 'h0' })).toBe(false);
  });
});

describe('canBringBackPlayers', () => {
  it('is true while players are joining between hands', () => {
    expect(canBringBackPlayers({ status: MatchStatus.PLAYERS_JOINING, currentHandId: null })).toBe(
      true,
    );
  });

  it('is false while a hand is in progress', () => {
    expect(canBringBackPlayers({ status: MatchStatus.PLAYERS_JOINING, currentHandId: 'h1' })).toBe(
      false,
    );
  });

  it('is false once the match is under way', () => {
    expect(canBringBackPlayers({ status: MatchStatus.AWAITING, currentHandId: null })).toBe(false);
  });
});

describe('playerOfUser', () => {
  const match = buildMatch({
    players: [buildPlayer({ seat: 1 }), buildPlayer({ seat: 2, id: 'u2', kind: 'user' })],
  });

  it('finds the user player linked to the user', () => {
    expect(playerOfUser(match, 'u2')?.seat).toBe(2);
  });

  it('returns null for a user who is not playing', () => {
    expect(playerOfUser(match, 'someone')).toBeNull();
  });

  it('returns null when signed out', () => {
    expect(playerOfUser(match, null)).toBeNull();
  });
});

describe('isLateJoin', () => {
  it('is false before the first hand', () => {
    expect(isLateJoin(0)).toBe(false);
  });

  it('is true once a hand was played', () => {
    expect(isLateJoin(1)).toBe(true);
  });
});

describe('hasRoomForPlayer', () => {
  it('is true while fewer than 20 players are at the table', () => {
    expect(hasRoomForPlayer(buildMatch({ playerCount: 19 }))).toBe(true);
  });

  it('is false with 20 players at the table', () => {
    expect(hasRoomForPlayer(buildMatch({ playerCount: 20 }))).toBe(false);
  });

  it('does not count players who left', () => {
    const players = buildPlayers(20).map((player, index) =>
      index === 0 ? { ...player, active: false } : player,
    );

    expect(hasRoomForPlayer(buildMatch({ players }))).toBe(true);
  });
});

describe('canChooseAvatar', () => {
  it('accepts a guest', () => {
    expect(canChooseAvatar(buildPlayer({ kind: 'guest' }))).toBe(true);
  });

  it('refuses a user player, who has a profile of their own', () => {
    expect(canChooseAvatar(buildPlayer({ kind: 'user' }))).toBe(false);
  });
});

describe('canEditStartingScore', () => {
  it("allows a late joiner's", () => {
    expect(canEditStartingScore(buildPlayer({ lateJoiner: true }))).toBe(true);
  });

  it("refuses any other player's", () => {
    expect(canEditStartingScore(buildPlayer())).toBe(false);
  });
});

describe('movePlayer', () => {
  const players = buildPlayers(4);
  const seats = (moved: MatchPlayer[]): string[] =>
    moved.map((player) => `${player.id}@${player.seat}`);

  describe('when the player moves up', () => {
    it('takes the new seat and moves the players in between one seat down', () => {
      expect(seats(movePlayer(players, 'p4', 1))).toEqual(['p1@1', 'p4@2', 'p2@3', 'p3@4']);
    });
  });

  describe('when the player moves down', () => {
    it('takes the new seat and moves the players in between one seat up', () => {
      expect(seats(movePlayer(players, 'p1', 2))).toEqual(['p2@1', 'p3@2', 'p1@3', 'p4@4']);
    });
  });

  it('moves a player to a neighboring seat, swapping seats with the neighbor', () => {
    expect(seats(movePlayer(players, 'p3', 1))).toEqual(['p1@1', 'p3@2', 'p2@3', 'p4@4']);
  });

  it('keeps the seats of players left out, such as those who left', () => {
    const [first, , third] = players as [MatchPlayer, MatchPlayer, MatchPlayer];

    expect(seats(movePlayer([first, third], 'p3', 0))).toEqual(['p3@1', 'p1@3']);
  });

  describe('when the player stays in place', () => {
    it('keeps the order and the seats', () => {
      expect(seats(movePlayer(players, 'p2', 1))).toEqual(['p1@1', 'p2@2', 'p3@3', 'p4@4']);
    });
  });

  describe('with a position off the table', () => {
    it('keeps the order and the seats', () => {
      expect(seats(movePlayer(players, 'p1', 4))).toEqual(['p1@1', 'p2@2', 'p3@3', 'p4@4']);
      expect(seats(movePlayer(players, 'p1', -1))).toEqual(['p1@1', 'p2@2', 'p3@3', 'p4@4']);
    });
  });

  describe('with an unknown player', () => {
    it('keeps the order and the seats', () => {
      expect(seats(movePlayer(players, 'nobody', 1))).toEqual(['p1@1', 'p2@2', 'p3@3', 'p4@4']);
    });
  });
});

describe('nextLeadPlayer', () => {
  const players = buildPlayers(4);

  describe('for the first hand', () => {
    it('returns the first seat', () => {
      expect(nextLeadPlayer(players, null)).toBe('p1');
    });
  });

  it('rotates clockwise from the previous lead', () => {
    expect(nextLeadPlayer(players, buildHand({ leadPlayer: 'p2' }))).toBe('p3');
  });

  it('wraps around after the last seat', () => {
    expect(nextLeadPlayer(players, buildHand({ leadPlayer: 'p4' }))).toBe('p1');
  });

  it('skips players who left', () => {
    const withLeaver = players.map((player) =>
      player.id === 'p3' ? { ...player, active: false } : player,
    );

    expect(nextLeadPlayer(withLeaver, buildHand({ leadPlayer: 'p2' }))).toBe('p4');
  });

  describe('when the previous lead left', () => {
    it('passes the lead to the next active seat after theirs', () => {
      const withLeaver = players.map((player) =>
        player.id === 'p2' ? { ...player, active: false } : player,
      );

      expect(nextLeadPlayer(withLeaver, buildHand({ leadPlayer: 'p2' }))).toBe('p3');
    });
  });

  describe('without active players', () => {
    it('returns null', () => {
      expect(nextLeadPlayer([], null)).toBeNull();
    });
  });
});
