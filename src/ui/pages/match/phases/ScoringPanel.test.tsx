import { ThemeProvider } from '@mui/material/styles';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { closeHand } from '~/data/matches';
import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

import { PlayerLinks } from '../PlayerLink';
import { type MatchView } from '../types';
import { ScoringPanel } from './ScoringPanel';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));
vi.mock('~/data/matches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  closeHand: vi.fn(),
}));

describe('ScoringPanel', () => {
  const hand = buildHand({ bids: [1, 1, 0] });
  const match = buildMatch({ currentHandId: hand.id, status: MatchStatus.SCORING });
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

  describe('closing the hand', () => {
    const complete = buildHand({ index: 1, bids: [1, 1, 0], tricksWon: [1, 1, 1] });

    beforeEach(async () => {
      vi.mocked(closeHand).mockReset().mockResolvedValue();
      renderWithTheme(<ScoringPanel view={view} hand={complete} />);
      await userEvent.click(screen.getByRole('button', { name: 'Encerrar a partida' }));
    });

    it('asks first', () => {
      expect(screen.getByRole('dialog', { name: 'Encerrar a partida 2?' })).toBeInTheDocument();
      expect(closeHand).not.toHaveBeenCalled();
    });

    it('closes it once confirmed', async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Encerrar' }));

      expect(closeHand).toHaveBeenCalledExactlyOnceWith('match-1', complete.id);
    });

    it('keeps it open when canceled', async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

      expect(closeHand).not.toHaveBeenCalled();
    });
  });

  describe('the row of a player', () => {
    it('opens the entry of their result when pressed', async () => {
      renderWithTheme(<ScoringPanel view={view} hand={hand} />);
      await userEvent.click(screen.getByRole('button', { name: 'Registrar resultado: Player 2' }));

      expect(
        screen.getByRole('dialog', { name: 'Rodadas feitas por Player 2' }),
      ).toBeInTheDocument();
    });

    it('opens it with Enter too', async () => {
      renderWithTheme(<ScoringPanel view={view} hand={hand} />);
      act(() => screen.getByRole('button', { name: 'Registrar resultado: Player 2' }).focus());
      await userEvent.keyboard('{Enter}');

      expect(
        screen.getByRole('dialog', { name: 'Rodadas feitas por Player 2' }),
      ).toBeInTheDocument();
    });

    it('closes the entry when the person no longer manages the match', async () => {
      const { rerender } = renderWithTheme(<ScoringPanel view={view} hand={hand} />);

      await userEvent.click(screen.getByRole('button', { name: 'Registrar resultado: Player 2' }));
      rerender(
        <ThemeProvider theme={theme}>
          <ScoringPanel view={{ ...view, canManage: false }} hand={hand} />
        </ThemeProvider>,
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('links to the page of the player only for who does not manage the match', () => {
      const rowsOf = (canManage: boolean): ReactElement => (
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <PlayerLinks matchId="match-1">
              <ScoringPanel view={{ ...view, canManage }} hand={hand} />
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
      renderWithTheme(<ScoringPanel view={{ ...view, canManage: false }} hand={hand} />);

      expect(
        screen.queryByRole('button', { name: /^Registrar resultado/ }),
      ).not.toBeInTheDocument();
    });

    it('has no menu', () => {
      renderWithTheme(<ScoringPanel view={view} hand={hand} />);

      expect(
        screen.queryByRole('button', { name: /^Mais opções: Player/ }),
      ).not.toBeInTheDocument();
    });
  });
});
