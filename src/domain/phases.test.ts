import { describe, expect, it } from 'vitest';

import { buildMatch } from '~/test/factories';

import { previousPhase } from './phases';
import { MatchStatus } from './types';

describe('previousPhase', () => {
  const phaseBefore = (status: MatchStatus, currentHandId: null | string = 'h0') =>
    previousPhase(buildMatch({ currentHandId, status }));

  it('goes back from the play to the bids', () => {
    expect(phaseBefore(MatchStatus.PLAYING)).toBe(MatchStatus.BIDDING);
  });

  it('goes back from the results to the play', () => {
    expect(phaseBefore(MatchStatus.SCORING)).toBe(MatchStatus.PLAYING);
  });

  it.each([MatchStatus.PLAYERS_JOINING, MatchStatus.AWAITING])(
    'goes back to the bids of a hand left open while the match is %s',
    (status) => {
      expect(phaseBefore(status)).toBe(MatchStatus.BIDDING);
      expect(phaseBefore(status, null)).toBeNull();
    },
  );

  it.each([MatchStatus.BIDDING, MatchStatus.CLOSED])('is null while the match is %s', (status) => {
    expect(phaseBefore(status)).toBeNull();
  });

  it('is null without a hand in progress', () => {
    expect(phaseBefore(MatchStatus.PLAYING, null)).toBeNull();
  });
});
