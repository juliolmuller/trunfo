import { describe, expect, it } from 'vitest';

import { buildMatch, buildPlayer } from '~/test/factories';

import { isOfferedTo, ownershipCandidates } from './ownership';

function userPlayer(userId: string, name: string, active = true) {
  return buildPlayer({ id: userId, kind: 'user', userId, name, active });
}

describe('ownershipCandidates', () => {
  it('lists the users who play in any of the matches', () => {
    const matches = [
      buildMatch({ players: [userPlayer('u1', 'Bia'), buildPlayer({ id: 'g1', name: 'Tio' })] }),
      buildMatch({ players: [userPlayer('u2', 'Ana')] }),
    ];

    expect(ownershipCandidates(matches, 'owner-uid')).toEqual([
      { userId: 'u2', name: 'Ana' },
      { userId: 'u1', name: 'Bia' },
    ]);
  });

  it('leaves out the owner', () => {
    const matches = [
      buildMatch({ players: [userPlayer('owner-uid', 'Eu'), userPlayer('u1', 'Bia')] }),
    ];

    expect(ownershipCandidates(matches, 'owner-uid').map((c) => c.userId)).toEqual(['u1']);
  });

  it('includes players who left', () => {
    const matches = [buildMatch({ players: [userPlayer('u1', 'Bia', false)] })];

    expect(ownershipCandidates(matches, 'owner-uid')).toEqual([{ userId: 'u1', name: 'Bia' }]);
  });

  it('lists each user once, with the name from the first match', () => {
    const matches = [
      buildMatch({ players: [userPlayer('u1', 'Bia Souza')] }),
      buildMatch({ players: [userPlayer('u1', 'Bia')] }),
    ];

    expect(ownershipCandidates(matches, 'owner-uid')).toEqual([
      { userId: 'u1', name: 'Bia Souza' },
    ]);
  });

  it('is empty when no match has another user', () => {
    expect(ownershipCandidates([buildMatch({ players: [] })], 'owner-uid')).toEqual([]);
  });
});

describe('isOfferedTo', () => {
  const match = buildMatch({ offer: { id: 'o1', madeAt: new Date(0), userId: 'u1', name: 'Bia' } });

  it('is true for the user the match is offered to', () => {
    expect(isOfferedTo(match, 'u1')).toBe(true);
  });

  it('is false for anyone else', () => {
    expect(isOfferedTo(match, 'u2')).toBe(false);
    expect(isOfferedTo(match, null)).toBe(false);
  });

  it('is false without an offer', () => {
    expect(isOfferedTo(buildMatch(), 'u1')).toBe(false);
  });
});
