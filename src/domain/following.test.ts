import { describe, expect, it } from 'vitest';

import { buildMatch } from '~/test/factories';

import { matchesToFollow } from './following';
import { MatchStatus } from './types';

describe('matchesToFollow', () => {
  it.each([MatchStatus.AWAITING, MatchStatus.BIDDING, MatchStatus.PLAYING, MatchStatus.SCORING])(
    'includes a match that is %s',
    (status) => {
      const match = buildMatch({ status });

      expect(matchesToFollow([match], 'ana')).toEqual([match]);
    },
  );

  it.each([MatchStatus.PLAYERS_JOINING, MatchStatus.CLOSED])(
    'leaves out a match that is %s',
    (status) => {
      expect(matchesToFollow([buildMatch({ status })], 'ana')).toEqual([]);
    },
  );

  it('leaves out the matches the user is a member of', () => {
    expect(matchesToFollow([buildMatch({ memberIds: ['ana'] })], 'ana')).toEqual([]);
  });

  it('leaves out a match offered to the user', () => {
    const offer = { id: 'o1', madeAt: new Date(0), name: 'Ana', userId: 'ana' };

    expect(matchesToFollow([buildMatch({ offer })], 'ana')).toEqual([]);
  });

  it('keeps a match offered to someone else', () => {
    const match = buildMatch({
      offer: { id: 'o1', madeAt: new Date(0), name: 'Bia', userId: 'bia' },
    });

    expect(matchesToFollow([match], 'ana')).toEqual([match]);
  });

  it('lists the newest first', () => {
    const older = buildMatch({ id: 'older', createdAt: new Date(1) });
    const newer = buildMatch({ id: 'newer', createdAt: new Date(2) });

    expect(matchesToFollow([older, newer], 'ana')).toEqual([newer, older]);
  });
});
