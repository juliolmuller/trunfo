import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { type MatchView } from '../types';
import { BiddingPanel } from './BiddingPanel';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));

describe('BiddingPanel', () => {
  const hand = buildHand({ playerTurn: 'p1' });
  const match = buildMatch({ currentHandId: hand.id, status: MatchStatus.BIDDING });
  const view: MatchView = {
    canManage: true,
    currentHand: hand,
    hands: [hand],
    isOwner: true,
    match,
    me: null,
    playerById: (playerId) => match.players.find((player) => player.id === playerId),
    rows: [],
    user: null,
  };

  it('opens the menu of a player below its button, aligned to the right edge', () => {
    renderWithTheme(<BiddingPanel view={view} hand={hand} />);

    const button = screen.getByRole('button', { name: 'Mais opções: Player 2' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });

  describe('the card at the top', () => {
    const renderBids = (bids: Array<null | number>): void => {
      const current = buildHand({ bids, playerTurn: 'p3' });

      renderWithTheme(<BiddingPanel view={{ ...view, currentHand: current }} hand={current} />);
    };

    it('shows the sum of the bids placed so far', () => {
      renderBids([2, 3, null]);

      expect(screen.getByRole('img', { name: 'Soma dos palpites: 5 de 3' })).toHaveTextContent('5');
    });

    it('shows zero when the only bids placed are zero', () => {
      renderBids([0, null, null]);

      expect(screen.getByRole('img', { name: 'Soma dos palpites: 0 de 3' })).toHaveTextContent('0');
    });

    it('stays face down without any bid', () => {
      renderBids([null, null, null]);

      expect(screen.getByRole('img', { name: 'Nenhum palpite ainda' })).not.toHaveTextContent('0');
    });
  });
});
