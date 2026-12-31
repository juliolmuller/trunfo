import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { reopenMatch } from '~/data/matches';
import { scoreboard } from '~/domain/scoreboard';
import { type Match, type MatchPlayer, MatchStatus } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { ClosedPanel } from './ClosedPanel';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));
vi.mock('~/data/matches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  reopenMatch: vi.fn(),
}));

function renderClosed(overrides: Partial<Match> = {}, isOwner = false): void {
  const match = buildMatch({ status: MatchStatus.CLOSED, handsPlayed: 1, ...overrides });

  renderWithTheme(
    <ClosedPanel
      view={{
        match,
        hands: [],
        currentHand: null,
        user: null,
        me: null,
        isOwner,
        canManage: false,
        rows: scoreboard(match.players, [], match.settings),
        playerById: (id) => match.players.find((player) => player.id === id),
      }}
    />,
  );
}

/**
 * The places of the podium of a closed match with these players.
 */
function podiumOf(players: MatchPlayer[]): HTMLElement[] {
  renderClosed({ players });

  return within(screen.getByRole('list', { name: 'Pódio' })).getAllByRole('listitem');
}

/**
 * Closes a match in which each player ends with one of the `scores`, by seat.
 */
function renderPodium(...scores: number[]): HTMLElement[] {
  return podiumOf(
    scores.map((startingScore, index) => buildPlayer({ seat: index + 1, startingScore })),
  );
}

describe('ClosedPanel', () => {
  it('shows the scoreboard of every player below the podium', () => {
    renderPodium(40, 30, 20, 10);

    const board = screen.getByRole('table', { name: 'Placar acumulado do jogo' });

    expect(within(board).getByText('Player 4')).toBeInTheDocument();
    expect(
      screen.getByRole('list', { name: 'Pódio' }).compareDocumentPosition(board)
        & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows the first three places, from the winner', () => {
    const places = renderPodium(40, 30, 20, 10);

    expect(places.map((place) => place.textContent)).toEqual([
      expect.stringContaining('Player 1'),
      expect.stringContaining('Player 2'),
      expect.stringContaining('Player 3'),
    ]);
    expect(
      within(screen.getByRole('list', { name: 'Pódio' })).queryByText('Player 4'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Player 1 venceu com +40 pontos')).toBeInTheDocument();
  });

  it('lists only the places taken when there are two players, and still shows the third step', () => {
    const places = renderPodium(40, 30);

    expect(places.map((place) => place.textContent)).toEqual([
      expect.stringContaining('Player 1'),
      expect.stringContaining('Player 2'),
    ]);
    expect(screen.getByText('3º').closest('li')).toHaveAttribute('aria-hidden', 'true');
  });

  describe('with players tied', () => {
    it('puts them together on their place, even with more than three on the podium', () => {
      const [first, second, third, ...rest] = renderPodium(40, 40, 20, 20, 10, 5);

      expect(rest).toHaveLength(0);
      expect(within(first!).getByLabelText('1º lugar')).toBeInTheDocument();
      expect(within(first!).getByText('Player 1 e Player 2')).toBeInTheDocument();
      expect(within(second!).getByLabelText('2º lugar')).toBeInTheDocument();
      expect(within(second!).getByText('Player 3 e Player 4')).toBeInTheDocument();
      expect(within(third!).getByLabelText('3º lugar')).toBeInTheDocument();
      expect(within(third!).getByText('Player 5')).toBeInTheDocument();
      expect(
        within(screen.getByRole('list', { name: 'Pódio' })).queryByText(/Player 6/),
      ).not.toBeInTheDocument();
      expect(screen.getByText('Empate na liderança com +40 pontos')).toBeInTheDocument();
    });

    it('names everyone, even those whose avatar does not fit', () => {
      const [first] = renderPodium(40, 40, 40, 40, 40);

      expect(
        within(first!).getByText('Player 1, Player 2, Player 3, Player 4 e Player 5'),
      ).toBeInTheDocument();
      expect(within(first!).getByText('+3')).toBeInTheDocument();
    });

    it('shows the score they share once', () => {
      const [first, second] = renderPodium(40, 40, 20, 20);

      expect(within(first!).getAllByText('+40 pontos')).toHaveLength(1);
      expect(within(second!).getAllByText('+20 pontos')).toHaveLength(1);
    });
  });

  it('leaves out who left before the end, and moves the others up', () => {
    const places = podiumOf([
      buildPlayer({ seat: 1, startingScore: 40, active: false }),
      buildPlayer({ seat: 2, startingScore: 30 }),
      buildPlayer({ seat: 3, startingScore: 20 }),
    ]);

    expect(places).toHaveLength(2);
    expect(within(places[0]!).getByText('Player 2')).toBeInTheDocument();
    expect(within(places[0]!).getByLabelText('1º lugar')).toBeInTheDocument();
    expect(screen.queryByText('Player 1')).not.toBeInTheDocument();
    expect(screen.getByText('Player 2 venceu com +30 pontos')).toBeInTheDocument();
  });

  describe('without any closed hand', () => {
    const reopen = { name: 'Reabrir o jogo' };

    beforeEach(() => {
      vi.mocked(reopenMatch).mockReset().mockResolvedValue();
    });

    it('says there are no results instead of showing a podium', () => {
      renderClosed({ handsPlayed: 0 });

      expect(screen.getByText('Jogo encerrado sem resultados')).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Pódio' })).not.toBeInTheDocument();
    });

    it('lets the owner reopen the match', async () => {
      renderClosed({ handsPlayed: 0, currentHandId: 'h0' }, true);
      await userEvent.click(screen.getByRole('button', reopen));

      expect(reopenMatch).toHaveBeenCalledExactlyOnceWith('match-1', 'h0');
    });

    it('tells the owner that reopening discards the hand in progress', () => {
      renderClosed({ handsPlayed: 0, currentHandId: 'h0' }, true);

      expect(screen.getByText(/A partida em andamento será descartada/)).toBeInTheDocument();
    });

    it('offers no reopening to anyone else', () => {
      renderClosed({ handsPlayed: 0 });

      expect(screen.queryByRole('button', reopen)).not.toBeInTheDocument();
    });
  });

  it('offers no reopening once a hand was closed', () => {
    renderClosed({}, true);

    expect(screen.queryByRole('button', { name: 'Reabrir o jogo' })).not.toBeInTheDocument();
  });
});
