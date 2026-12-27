import { describe, expect, it } from 'vitest';

import { buildPlayer } from '~/test/factories';

import { countConnected } from './presence';

const PLAYERS = [
  buildPlayer({ id: 'ana', kind: 'user', seat: 1 }),
  buildPlayer({ id: 'bia', kind: 'user', seat: 2 }),
  buildPlayer({ id: 'caio', kind: 'user', seat: 3, active: false }),
  buildPlayer({ id: 'guest', kind: 'guest', seat: 4 }),
];

describe('countConnected', () => {
  it('returns zero of each without connections', () => {
    expect(countConnected([], PLAYERS)).toEqual({ players: 0, spectators: 0 });
  });

  it('tells players from spectators', () => {
    expect(countConnected(['ana', 'bia', null, null, null], PLAYERS)).toEqual({
      players: 2,
      spectators: 3,
    });
  });

  it('counts a player on two devices once', () => {
    expect(countConnected(['ana', 'ana'], PLAYERS)).toEqual({ players: 1, spectators: 0 });
  });

  it('counts a player who left the match as a spectator', () => {
    expect(countConnected(['caio'], PLAYERS)).toEqual({ players: 0, spectators: 1 });
  });

  it('never counts a guest as connected', () => {
    expect(countConnected(['guest'], PLAYERS)).toEqual({ players: 0, spectators: 1 });
  });
});
