import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { HistoryPanel } from './HistoryPanel';

describe('HistoryPanel', () => {
  it('links to the page of every closed hand, newest first', () => {
    const match = buildMatch({ handsPlayed: 2 });

    renderWithTheme(
      <MemoryRouter>
        <HistoryPanel
          view={{
            canManage: true,
            currentHand: null,
            hands: [
              buildHand({ cardsPerHand: 1, closedAt: new Date(0) }),
              buildHand({ closedAt: new Date(0), index: 1, trumpColor: 'blue' }),
              buildHand({ index: 2 }),
            ],
            isOwner: true,
            match,
            me: null,
            playerById: () => undefined,
            rows: [],
            user: null,
          }}
        />
      </MemoryRouter>,
    );

    const links = screen.getAllByRole('link');

    expect(links.map((link) => link.textContent)).toEqual([
      'Partida 2 · 3 cartasCor-trunfo: Azul',
      'Partida 1 · 1 carta',
    ]);
    expect(links[0]).toHaveAttribute('href', '/matches/match-1/hands/hand-1');
  });
});
