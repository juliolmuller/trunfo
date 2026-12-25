import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { type MatchView } from '../types';
import { ScoringPanel } from './ScoringPanel';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));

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

  it('opens the menu of a player below its button, aligned to the right edge', () => {
    renderWithTheme(<ScoringPanel view={view} hand={hand} />);

    const button = screen.getByRole('button', { name: 'Mais opções: Player 2' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });

  describe('the row of a player', () => {
    it('opens the entry of their result when pressed', () => {
      renderWithTheme(<ScoringPanel view={view} hand={hand} />);
      fireEvent.click(screen.getByRole('button', { name: 'Registrar resultado: Player 2' }));

      expect(
        screen.getByRole('dialog', { name: 'Rodadas feitas por Player 2' }),
      ).toBeInTheDocument();
    });

    it('counts holding Enter as one press', () => {
      renderWithTheme(<ScoringPanel view={view} hand={hand} />);

      const row = screen.getByRole('button', { name: 'Registrar resultado: Player 2' });

      expect(fireEvent.keyDown(row, { key: 'Enter' })).toBe(true);
      expect(fireEvent.keyDown(row, { key: 'Enter', repeat: true })).toBe(false);
    });

    it('can only be pressed by who manages the match', () => {
      renderWithTheme(<ScoringPanel view={{ ...view, canManage: false }} hand={hand} />);

      expect(
        screen.queryByRole('button', { name: /^Registrar resultado/ }),
      ).not.toBeInTheDocument();
    });

    it('keeps only the other action in the menu, with an icon', () => {
      renderWithTheme(<ScoringPanel view={view} hand={hand} />);
      fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Player 2' }));

      const item = screen.getByRole('menuitem');

      expect(item).toHaveTextContent('Liberar para informar de novo');
      expect(item.querySelector('svg')).toBeInTheDocument();
    });
  });
});
