import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_PLAYERS } from '~/domain/settings';
import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';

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
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('lists changing the status only on the development server', () => {
    const view = buildView(MatchStatus.BIDDING, true);

    expect(texts(view)).toContain('owner.changeStatus');
    vi.stubEnv('DEV', false);
    expect(texts(view)).not.toContain('owner.changeStatus');
  });

  it('lists how to enter a bid while the owner collects them', () => {
    expect(texts(buildView(MatchStatus.BIDDING, true, { playerTurn: 'p1' }))).toEqual(
      expect.arrayContaining(['keyboard.does.bid', 'bidding.submit']),
    );
  });

  it('lists Enter to record a bid', () => {
    const shown = shortcutsFor(buildView(MatchStatus.BIDDING, true, { playerTurn: 'p1' }));

    expect(shown).toContainEqual({ does: 'bidding.submit', keys: ['Enter'] });
  });

  it('lists what Ctrl + Enter moves on to once every bid is placed', () => {
    const shown = texts(buildView(MatchStatus.BIDDING, true, { bids: [1, 1, 0] }));

    expect(shown).toContain('bidding.start');
    expect(shown).not.toContain('keyboard.does.bid');
  });

  it('lists canceling the hand only while there is one', () => {
    const between = { ...buildView(MatchStatus.AWAITING, true), currentHand: null };

    expect(texts(buildView(MatchStatus.PLAYING, true))).toContain('owner.cancelHand');
    expect(texts(between)).not.toContain('owner.cancelHand');
  });

  it('lists adding a player only while there is room', () => {
    const view = buildView(MatchStatus.PLAYERS_JOINING, true);
    const players = Array.from({ length: MAX_PLAYERS }, (_, seat) =>
      buildPlayer({ id: `p${seat}`, seat }),
    );

    expect(texts(view)).toContain('keyboard.does.addPlayer');
    expect(texts({ ...view, match: { ...view.match, players } })).not.toContain(
      'keyboard.does.addPlayer',
    );
  });

  it('lists choosing the next result only while more than one is missing', () => {
    const scoring = (tricksWon: Array<null | number>): string[] =>
      texts(buildView(MatchStatus.SCORING, true, { bids: [1, 1, 1], tricksWon }));

    expect(scoring([1])).toContain('keyboard.does.choosePlayer');
    expect(scoring([1, 1])).not.toContain('keyboard.does.choosePlayer');
  });

  it('lists managing the players between hands, in any section', () => {
    const shown = shortcutsFor(buildView(MatchStatus.AWAITING, true), { tableShown: false });

    expect(shown).toContainEqual({ does: 'players.manage', keys: ['J'] });
    expect(shown.map(({ does }) => does)).not.toContain('keyboard.does.addPlayer');
  });

  it('lists managing the players between hands at a full table too', () => {
    const awaiting = buildView(MatchStatus.AWAITING, true);
    const players = Array.from({ length: MAX_PLAYERS }, (_, seat) =>
      buildPlayer({ id: `p${seat}`, seat }),
    );

    expect(texts({ ...awaiting, match: { ...awaiting.match, players } })).toContain(
      'players.manage',
    );
  });

  it.each([MatchStatus.BIDDING, MatchStatus.PLAYING, MatchStatus.SCORING])(
    'lists nothing about the players while the match is %s',
    (status) => {
      const keys = shortcutsFor(buildView(status, true)).flatMap((shortcut) => shortcut.keys);

      expect(keys).not.toContain('J');
    },
  );

  it('lists only the general keys for a player with nothing to enter now', () => {
    const view = buildView(MatchStatus.BIDDING, false, { playerTurn: 'p1' });

    expect(texts({ ...view, me: view.match.players[1] ?? null })).toEqual([
      'keyboard.does.share',
      'keyboard.does.close',
      'keyboard.does.help',
    ]);
  });

  it('leaves out the keys of the table while a phone shows another section', () => {
    const shown = shortcutsFor(buildView(MatchStatus.BIDDING, true, { playerTurn: 'p1' }), {
      tableShown: false,
    });

    expect(shown.map(({ does }) => does)).toEqual([
      'owner.editSettings',
      'owner.changeStatus',
      'keyboard.does.share',
      'owner.close',
      'keyboard.does.close',
      'keyboard.does.help',
    ]);
  });

  it('lists only Ctrl + Enter to deal, since the cards are chosen in the dialog', () => {
    const shown = texts(buildView(MatchStatus.AWAITING, true));

    expect(shown[0]).toBe('awaiting.deal');
    expect(shown).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/keyboard\.does\.(?:cards|step|erase)/)]),
    );
  });

  it.each([
    ['players.start', MatchStatus.PLAYERS_JOINING, {}],
    ['awaiting.deal', MatchStatus.AWAITING, {}],
    ['bidding.start', MatchStatus.BIDDING, { bids: [1, 1, 0] }],
    ['playing.collect', MatchStatus.PLAYING, { bids: [1, 1, 0] }],
    ['scoring.close', MatchStatus.SCORING, { bids: [1, 1, 0], tricksWon: [1, 1, 1] }],
  ])('lists Ctrl + Enter for %s when its button is enabled', (action, status, options) => {
    expect(shortcutsFor(buildView(status, true, options))).toContainEqual({
      does: action,
      keys: ['Ctrl + Enter'],
    });
  });

  it.each([
    ['players.start', MatchStatus.PLAYERS_JOINING, { playerCount: 1 }],
    ['awaiting.deal', MatchStatus.AWAITING, { playerCount: 1 }],
    ['bidding.start', MatchStatus.BIDDING, { bids: [1, 1] }],
    ['scoring.close', MatchStatus.SCORING, { bids: [1, 1, 0], tricksWon: [0, 0, 0] }],
  ])('leaves out Ctrl + Enter for %s while its button is disabled', (action, status, options) => {
    expect(texts(buildView(status, true, options))).not.toContain(action);
  });

  it('leaves out the deal while the table order is being saved', () => {
    const shown = shortcutsFor(buildView(MatchStatus.AWAITING, true), {
      reordering: true,
    });

    expect(shown.map(({ does }) => does)).not.toContain('awaiting.deal');
  });
});
