import { describe, expect, it } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';

import { shortcutsFor } from './shortcuts';
import { type MatchView } from './types';

function buildView(
  status: MatchStatus,
  canManage: boolean,
  { playerCount = 3, ...options }: { playerCount?: number } & Parameters<typeof buildHand>[0] = {},
): MatchView {
  const hand = buildHand(options);

  return {
    canManage,
    currentHand: hand,
    hands: [hand],
    isOwner: canManage,
    match: buildMatch({ currentHandId: hand.id, playerCount, status }),
    me: null,
    playerById: () => undefined,
    rows: [],
    user: null,
  };
}

const texts = (view: MatchView): string[] => shortcutsFor(view).map(({ does }) => does);

describe('shortcutsFor', () => {
  it('lists how to enter a bid while the owner collects them', () => {
    expect(texts(buildView(MatchStatus.BIDDING, true, { playerTurn: 'p1' }))).toEqual(
      expect.arrayContaining(['keyboard.does.bid', 'bidding.submit']),
    );
  });

  it('lists what Enter moves on to once every bid is placed', () => {
    const shown = texts(buildView(MatchStatus.BIDDING, true, { bids: [1, 1, 0] }));

    expect(shown).toContain('bidding.start');
    expect(shown).not.toContain('keyboard.does.bid');
  });

  it('lists only the general keys for who is just watching', () => {
    expect(texts(buildView(MatchStatus.BIDDING, false, { playerTurn: 'p1' }))).toEqual([
      'keyboard.does.close',
      'keyboard.does.help',
    ]);
  });

  it('lists only Enter to deal, since the cards are chosen in the dialog', () => {
    expect(texts(buildView(MatchStatus.AWAITING, true))).toEqual([
      'awaiting.deal',
      'keyboard.does.close',
      'keyboard.does.help',
    ]);
  });

  it.each([
    ['players.start', MatchStatus.PLAYERS_JOINING, {}],
    ['awaiting.deal', MatchStatus.AWAITING, {}],
    ['bidding.start', MatchStatus.BIDDING, { bids: [1, 1, 0] }],
    ['playing.collect', MatchStatus.PLAYING, { bids: [1, 1, 0] }],
    ['scoring.close', MatchStatus.SCORING, { bids: [1, 1, 0], tricksWon: [1, 1, 1] }],
  ])('lists Enter for %s when its button is enabled', (action, status, options) => {
    expect(texts(buildView(status, true, options))).toContain(action);
  });

  it.each([
    ['players.start', MatchStatus.PLAYERS_JOINING, { playerCount: 1 }],
    ['awaiting.deal', MatchStatus.AWAITING, { playerCount: 1 }],
    ['bidding.start', MatchStatus.BIDDING, { bids: [1, 1] }],
    ['scoring.close', MatchStatus.SCORING, { bids: [1, 1, 0], tricksWon: [0, 0, 0] }],
  ])('leaves out Enter for %s while its button is disabled', (action, status, options) => {
    expect(texts(buildView(status, true, options))).not.toContain(action);
  });

  it('leaves out the deal while the table order is being saved', () => {
    const shown = shortcutsFor(buildView(MatchStatus.AWAITING, true), {
      reordering: true,
    });

    expect(shown.map(({ does }) => does)).not.toContain('awaiting.deal');
  });
});
