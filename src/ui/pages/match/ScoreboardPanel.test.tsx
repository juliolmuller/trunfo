import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { scoreboard } from '~/domain/scoreboard';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { ScoreboardPanel } from './ScoreboardPanel';

describe('ScoreboardPanel', () => {
  it('explains the tiebreakers, in the order they apply', () => {
    const match = buildMatch({ playerCount: 2 });
    const hands = [
      buildHand({
        players: ['p1', 'p2'],
        bids: [1, 1],
        tricksWon: [1, 1],
        closedAt: new Date(0),
      }),
    ];

    renderWithTheme(
      <ScoreboardPanel
        view={{
          match,
          hands,
          currentHand: null,
          user: null,
          me: null,
          isOwner: false,
          canManage: false,
          rows: scoreboard(match.players, hands, match.settings),
          playerById: (id) => match.players.find((player) => player.id === id),
        }}
      />,
    );

    const note = screen.getByRole('region', { name: 'Critérios de desempate' });

    expect(
      within(note)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'mais partidas jogadas',
      'mais partidas sem perder pontos',
      'maior soma de palpites',
      'mais rodadas feitas',
    ]);
  });
});
