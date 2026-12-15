import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useAuth, useMatch } from '~/helpers';
import { type Hand, type Player, type User } from '~/models';
import { buildAuthValue, buildMatchValue } from '~/test/context-mocks';
import { buildHand, buildPlayer } from '~/test/factories';

import { ActionControls } from './ActionControls';

vi.mock('~/helpers', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useAuth: vi.fn(),
    useMatch: vi.fn(),
  };
});

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

const user: User = { id: 'user-1', name: 'Ana', avatar: 'ana.svg' };

function renderActionControls({
  matchHands = [] as Hand[],
  matchPlayers = [] as Player[],
  currentUser = user,
}: {
  currentUser?: User;
  matchHands?: Hand[];
  matchPlayers?: Player[];
}) {
  const matchContext = buildMatchValue({
    activeMatchHands: matchHands,
    activeMatchPlayers: matchPlayers,
  });

  vi.mocked(useAuth).mockReturnValue(buildAuthValue(currentUser));
  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<ActionControls />);

  return matchContext;
}

describe('ActionControls', () => {
  describe('when no player has been added yet', () => {
    it('offers to add a player and to start the match', () => {
      renderActionControls({});

      expect(screen.getByRole('button', { name: 'Adicionar novo jogador' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Iniciar jogo' })).toBeInTheDocument();
    });

    it('starts the match when the owner asks to', async () => {
      const actions = userEvent.setup();
      const { startMatch } = renderActionControls({});

      await actions.click(screen.getByRole('button', { name: 'Iniciar jogo' }));

      expect(startMatch).toHaveBeenCalledOnce();
    });
  });

  describe('when the match already has hands played', () => {
    it('offers to resume the match instead of starting it', async () => {
      const actions = userEvent.setup();
      const { startMatch } = renderActionControls({ matchHands: [buildHand()] });

      expect(screen.queryByRole('button', { name: 'Iniciar jogo' })).not.toBeInTheDocument();

      await actions.click(screen.getByRole('button', { name: 'Retomar jogo' }));

      expect(startMatch).toHaveBeenCalledOnce();
    });
  });

  describe('when the owner opens the player form', () => {
    it('adds the typed player to the match', async () => {
      const actions = userEvent.setup();
      const { addOfflinePlayer } = renderActionControls({});

      await actions.click(screen.getByRole('button', { name: 'Adicionar novo jogador' }));

      const nameField = screen.getByRole('textbox', { name: 'Nome do Jogador' });

      await actions.type(nameField, 'Bia{Enter}');

      expect(addOfflinePlayer).toHaveBeenCalledWith('Bia');
    });

    describe('when the signed user has not joined yet', () => {
      it('offers to join as a player', async () => {
        const actions = userEvent.setup();
        const { addCurrentUser } = renderActionControls({});

        await actions.click(screen.getByRole('button', { name: 'Adicionar novo jogador' }));
        await actions.click(screen.getByRole('button', { name: 'Adicionar-se como Jogador' }));

        expect(addCurrentUser).toHaveBeenCalledOnce();
      });
    });

    describe('when the signed user already joined', () => {
      it('hides the option to join again', async () => {
        const actions = userEvent.setup();

        renderActionControls({
          matchPlayers: [buildPlayer({ id: 'player-1', userId: 'user-1' })],
        });

        await actions.click(screen.getByRole('button', { name: 'Adicionar novo jogador' }));

        expect(
          screen.queryByRole('button', { name: 'Adicionar-se como Jogador' }),
        ).not.toBeInTheDocument();
      });
    });
  });
});
