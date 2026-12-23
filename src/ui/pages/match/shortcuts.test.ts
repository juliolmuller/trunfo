import { describe, expect, it } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';

import { shortcutsFor } from './shortcuts';
import { type MatchView } from './types';

function buildView(status: MatchStatus, canManage: boolean, playerTurn: null | string): MatchView {
  const hand = buildHand({ playerTurn });

  return {
    canManage,
    currentHand: hand,
    hands: [hand],
    isOwner: canManage,
    match: buildMatch({ currentHandId: hand.id, status }),
    me: null,
    playerById: () => undefined,
    rows: [],
    user: null,
  };
}

const texts = (view: MatchView): string[] => shortcutsFor(view).map(({ does }) => does);

describe('shortcutsFor', () => {
  it('lists how to enter a bid while the owner collects them', () => {
    expect(texts(buildView(MatchStatus.BIDDING, true, 'p1'))).toEqual(
      expect.arrayContaining(['keyboard.does.bid', 'bidding.submit']),
    );
  });

  it('lists what Enter moves on to once every bid is placed', () => {
    const shown = texts(buildView(MatchStatus.BIDDING, true, null));

    expect(shown).toContain('bidding.start');
    expect(shown).not.toContain('keyboard.does.bid');
  });

  it('lists only the general keys for who is just watching', () => {
    expect(texts(buildView(MatchStatus.BIDDING, false, 'p1'))).toEqual([
      'keyboard.does.close',
      'keyboard.does.help',
    ]);
  });
});
