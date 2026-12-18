import { describe, expect, it } from 'vitest';

import { buildHand, buildMatch, buildPlayer, buildPlayers } from '~/test/factories';

import {
  activePlayers,
  canBringBackPlayers,
  canRemovePlayers,
  hasRoomForPlayer,
  isLateJoin,
  joiningScore,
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

describe('joiningScore', () => {
  const settings = { ...buildMatch().settings, lateJoinStartingScore: -10 };

  it('is 0 before the first hand', () => {
    expect(joiningScore(buildMatch({ handsPlayed: 0, settings }))).toBe(0);
  });

  it('is the late join starting score once a hand was played', () => {
    expect(joiningScore(buildMatch({ handsPlayed: 2, settings }))).toBe(-10);
  });
});

describe('movePlayer', () => {
  const players = buildPlayers(3);

  it('moves a player one seat up, swapping seats with their neighbor', () => {
    expect(movePlayer(players, 'p3', -1).map((player) => `${player.id}@${player.seat}`)).toEqual([
      'p1@1',
      'p3@2',
      'p2@3',
    ]);
  });

  it('keeps the seats of players left out, such as those who left', () => {
    const [first, , third] = players as [MatchPlayer, MatchPlayer, MatchPlayer];

    expect(
      movePlayer([first, third], 'p3', -1).map((player) => `${player.id}@${player.seat}`),
    ).toEqual(['p3@1', 'p1@3']);
  });

  it('keeps the order when moving past the end', () => {
    expect(movePlayer(players, 'p3', 1).map((player) => player.id)).toEqual(['p1', 'p2', 'p3']);
  });

  it('keeps the order when moving past the start', () => {
    expect(movePlayer(players, 'p1', -1).map((player) => player.id)).toEqual(['p1', 'p2', 'p3']);
  });

  describe('with an unknown player', () => {
    it('keeps the order and the seats', () => {
      expect(
        movePlayer(players, 'nobody', 1).map((player) => `${player.id}@${player.seat}`),
      ).toEqual(['p1@1', 'p2@2', 'p3@3']);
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
