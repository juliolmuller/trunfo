import { fireEvent, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { HistoryPanel } from './HistoryPanel';
import { type MatchView } from './types';

vi.mock('~/data/matches', () => ({ correctEntries: vi.fn(), entryEdits: vi.fn() }));

describe('HistoryPanel', () => {
  it('counts a held Enter as one press, in the correction and on the button that opens it', async () => {
    const hand = buildHand({ bids: [1, 1, 0], closedAt: new Date(0), tricksWon: [1, 1, 1] });
    const match = buildMatch({ handsPlayed: 1, status: MatchStatus.AWAITING });
    const view: MatchView = {
      canManage: true,
      currentHand: null,
      hands: [hand],
      isOwner: true,
      match,
      me: null,
      playerById: (id) => match.players.find((player) => player.id === id),
      rows: [],
      user: null,
    };

    renderWithTheme(
      <MemoryRouter>
        <HistoryPanel view={view} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Partida 1/ }));

    const button = await screen.findByRole('button', { name: 'Corrigir' });

    fireEvent.click(button);

    const field = screen.getAllByLabelText('Palpite')[0]!;

    // `fireEvent` returns false when the browser is kept from acting on the key.
    for (const element of [field, button]) {
      expect(fireEvent.keyDown(element, { key: 'Enter', repeat: true })).toBe(false);
    }
  });
});
