import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { scoreboard } from '~/domain/scoreboard';
import { buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { ClosedPanel } from './ClosedPanel';

/**
 * Closes a match in which each player ends with one of the `scores`, by seat.
 */
function renderPodium(...scores: number[]): HTMLElement[] {
  const players = scores.map((startingScore, index) =>
    buildPlayer({ seat: index + 1, startingScore }),
  );
  const match = buildMatch({ players });

  renderWithTheme(
    <ClosedPanel
      view={{
        match,
        hands: [],
        currentHand: null,
        user: null,
        me: null,
        isOwner: false,
        canManage: false,
        rows: scoreboard(players, [], match.settings),
        playerById: (id) => players.find((player) => player.id === id),
      }}
    />,
  );

  return within(screen.getByRole('list', { name: 'Pódio' })).getAllByRole('listitem');
}

describe('ClosedPanel', () => {
  it('shows the first three places, from the winner', () => {
    const places = renderPodium(40, 30, 20, 10);

    expect(places.map((place) => place.textContent)).toEqual([
      expect.stringContaining('Player 1'),
      expect.stringContaining('Player 2'),
      expect.stringContaining('Player 3'),
    ]);
    expect(screen.queryByText('Player 4')).not.toBeInTheDocument();
    expect(screen.getByText('Player 1 venceu com +40 pontos')).toBeInTheDocument();
  });

  it('lists only the places taken when there are two players', () => {
    const places = renderPodium(40, 30);

    expect(places.map((place) => place.textContent)).toEqual([
      expect.stringContaining('Player 1'),
      expect.stringContaining('Player 2'),
    ]);
  });

  describe('with players tied', () => {
    it('puts them together on their place, even with more than three on the podium', () => {
      const [first, third, ...rest] = renderPodium(40, 40, 20, 20, 10);

      expect(rest).toHaveLength(0);
      expect(within(first!).getByLabelText('1º lugar')).toBeInTheDocument();
      expect(within(first!).getByText('Player 1')).toBeInTheDocument();
      expect(within(first!).getByText('Player 2')).toBeInTheDocument();
      expect(within(third!).getByLabelText('3º lugar')).toBeInTheDocument();
      expect(within(third!).getByText('Player 3')).toBeInTheDocument();
      expect(within(third!).getByText('Player 4')).toBeInTheDocument();
      expect(screen.queryByText('Player 5')).not.toBeInTheDocument();
      expect(screen.getByText('Empate na liderança com +40 pontos')).toBeInTheDocument();
    });

    it('shows the score they share once', () => {
      const [first, third] = renderPodium(40, 40, 20, 20);

      expect(within(first!).getAllByText('+40 pontos')).toHaveLength(1);
      expect(within(third!).getAllByText('+20 pontos')).toHaveLength(1);
    });
  });
});
