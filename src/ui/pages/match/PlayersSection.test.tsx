import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { moveSeat } from '~/data/matches';
import { MatchStatus } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { PlayersSection } from './PlayersSection';
import { type MatchView } from './types';

vi.mock('~/data/matches', () => ({
  addGuest: vi.fn(),
  HandInProgressError: class extends Error {},
  moveSeat: vi.fn(() => Promise.resolve()),
  PlayersNotJoiningError: class extends Error {},
  rejoinPlayer: vi.fn(),
  removePlayer: vi.fn(),
  renamePlayer: vi.fn(),
  SeatMoveInProgressError: class extends Error {},
  setStartingScore: vi.fn(),
}));

describe('PlayersSection', () => {
  const ana = buildPlayer({ id: 'ana', name: 'Ana', seat: 1 });
  const bia = buildPlayer({ id: 'bia', name: 'Bia', seat: 2 });
  const caio = buildPlayer({ id: 'caio', name: 'Caio', seat: 3 });
  const match = buildMatch({
    owner: 'owner-uid',
    players: [ana, bia, caio],
    status: MatchStatus.PLAYERS_JOINING,
  });
  const view: MatchView = {
    canManage: true,
    currentHand: null,
    hands: [],
    isOwner: true,
    match,
    me: null,
    playerById: (playerId) => match.players.find((player) => player.id === playerId),
    rows: [],
    user: null,
  };

  beforeEach(() => {
    vi.mocked(moveSeat).mockClear();
  });

  it('moves a player with the menu actions, without dragging', async () => {
    renderWithTheme(<PlayersSection view={view} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Caio' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Mover para cima' }));

    await waitFor(() =>
      expect(vi.mocked(moveSeat).mock.lastCall?.slice(0, 4)).toEqual([
        'match-1',
        [ana, bia, caio],
        'caio',
        1,
      ]),
    );
  });

  it('disables the move actions at the ends of the list', async () => {
    renderWithTheme(<PlayersSection view={view} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Ana' }));
    expect(screen.getByRole('menuitem', { name: 'Mover para cima' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('menuitem', { name: 'Mover para baixo' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('opens the menu of a player below its button, aligned to the right edge', () => {
    renderWithTheme(<PlayersSection view={view} />);

    const button = screen.getByRole('button', { name: 'Mais opções: Bia' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });
});
