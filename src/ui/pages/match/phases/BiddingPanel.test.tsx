import { ThemeProvider } from '@mui/material/styles';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch, buildPlayers } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

import { PlayerLinks } from '../PlayerLink';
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
    user: { id: 'owner-uid', name: 'Ana Souza', photoURL: null, accountPhotoURL: null },
  };

  const renderBids = (bids: Array<null | number>): void => {
    const current = buildHand({ bids, playerTurn: 'p3' });

    renderWithTheme(<BiddingPanel view={{ ...view, currentHand: current }} hand={current} />);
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

  describe('the row of a player', () => {
    it('opens the entry of their bid when pressed', async () => {
      renderWithTheme(<BiddingPanel view={view} hand={hand} />);
      await userEvent.click(screen.getByRole('button', { name: 'Registrar palpite: Player 2' }));

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 2' })).toBeInTheDocument();
    });

    it('opens it with Enter too', async () => {
      renderWithTheme(<BiddingPanel view={view} hand={hand} />);
      act(() => screen.getByRole('button', { name: 'Registrar palpite: Player 2' }).focus());
      await userEvent.keyboard('{Enter}');

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 2' })).toBeInTheDocument();
    });

    it('closes the entry when the person no longer manages the match', async () => {
      const { rerender } = renderWithTheme(<BiddingPanel view={view} hand={hand} />);

      await userEvent.click(screen.getByRole('button', { name: 'Registrar palpite: Player 2' }));
      rerender(
        <ThemeProvider theme={theme}>
          <BiddingPanel view={{ ...view, canManage: false }} hand={hand} />
        </ThemeProvider>,
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('links to the page of the player only for who does not manage the match', () => {
      const rowsOf = (canManage: boolean): ReactElement => (
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <PlayerLinks matchId="match-1">
              <BiddingPanel view={{ ...view, canManage }} hand={hand} />
            </PlayerLinks>
          </MemoryRouter>
        </ThemeProvider>
      );
      const { rerender } = render(rowsOf(false));

      expect(screen.getByRole('link', { name: /Player 2/ })).toBeInTheDocument();

      rerender(rowsOf(true));

      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(screen.getByText('Player 2')).toBeInTheDocument();
    });

    it('can only be pressed by who manages the match', () => {
      renderWithTheme(<BiddingPanel view={{ ...view, canManage: false }} hand={hand} />);

      expect(screen.queryByRole('button', { name: /^Registrar palpite/ })).not.toBeInTheDocument();
    });

    it('keeps only the other action in the menu, with an icon', () => {
      renderWithTheme(<BiddingPanel view={view} hand={hand} />);
      fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Player 2' }));

      const item = screen.getByRole('menuitem');

      expect(item).toHaveTextContent('Dar a vez');
      expect(item.querySelector('svg')).toBeInTheDocument();
    });
  });

  describe('what a screen reader hears', () => {
    it('is only the turn, before the first bid', () => {
      renderBids([null, null, null]);

      expect(screen.getByText('Vez de Player 3 palpitar.')).toHaveAttribute('role', 'status');
    });

    it('is the turn and the sum of the bids, once there is one', () => {
      renderBids([1, 0, null]);

      expect(
        screen.getByText('Vez de Player 3 palpitar. Soma dos palpites: 1 de 3'),
      ).toHaveAttribute('role', 'status');
    });
  });

  describe('for someone who is not at the table', () => {
    const showSpectator = (bids: Array<null | number>, playerTurn: null | string): void => {
      const current = buildHand({ bids, playerTurn });

      renderWithTheme(
        <BiddingPanel
          view={{ ...view, canManage: false, currentHand: current, isOwner: false, user: null }}
          hand={current}
        />,
      );
    };

    it('does not say whose turn it is', () => {
      showSpectator([1, null, null], 'p2');

      expect(screen.queryByText(/Vez de/)).not.toBeInTheDocument();
      expect(screen.queryByText('Na vez')).not.toBeInTheDocument();
    });

    it('shows the bids and tells a screen reader only their sum', () => {
      showSpectator([1, null, null], 'p2');

      expect(screen.getByRole('img', { name: 'Palpite de Player 1: 1' })).toBeInTheDocument();
      // The other region tells the trump color, which this hand has none.
      expect(
        screen
          .getAllByRole('status')
          .map((region) => region.textContent)
          .join(''),
      ).toBe('Soma dos palpites: 1 de 3');
    });

    it('says when everyone has bid', () => {
      showSpectator([1, 0, 1], null);

      expect(screen.getByText('Todos palpitaram.')).toBeInTheDocument();
    });
  });

  it('highlights whose turn it is for a player waiting for theirs', () => {
    const players = buildPlayers(3).map((player) =>
      player.id === 'p1' ? { ...player, id: 'u1', kind: 'user' as const, userId: 'u1' } : player,
    );
    const current = buildHand({
      bids: [1, null, null],
      players: players.map(({ id }) => id),
      playerTurn: 'p2',
    });

    renderWithTheme(
      <BiddingPanel
        view={{
          ...view,
          canManage: false,
          currentHand: current,
          isOwner: false,
          match: { ...match, players },
          me: players[0]!,
          playerById: (playerId) => players.find((player) => player.id === playerId),
          user: { id: 'u1', name: 'Player 1', photoURL: null, accountPhotoURL: null },
        }}
        hand={current}
      />,
    );

    expect(screen.getByRole('img', { name: 'Palpite de Player 1: 1' })).toBeInTheDocument();
    expect(screen.getByText('Vez de Player 2')).toBeInTheDocument();
    expect(screen.getByText('Na vez')).toBeInTheDocument();
  });

  describe('the card at the top', () => {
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
