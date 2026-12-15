import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuth, useMatch } from '~/helpers';
import { type Player, type User } from '~/models';
import { buildAuthValue, buildMatchValue } from '~/test/context-mocks';
import { buildPlayer } from '~/test/factories';

import { OverallScoreBoard } from './OverallScoreBoard';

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

const players = [
  buildPlayer({ id: 'player-1', name: 'Ana', userId: 'user-1' }),
  buildPlayer({ id: 'player-2', name: 'Bia', avatar: 'bia.svg', order: 2 }),
];

function renderScoreBoard({
  currentUser,
  boardPlayers = players,
}: {
  boardPlayers?: Player[];
  currentUser?: User;
}) {
  const matchContext = buildMatchValue({ activeMatchPlayers: boardPlayers });

  vi.mocked(useAuth).mockReturnValue(buildAuthValue(currentUser));
  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<OverallScoreBoard players={boardPlayers} />);

  return matchContext;
}

describe('OverallScoreBoard', () => {
  beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  describe('when it is rendered', () => {
    it('shows every player and their score', () => {
      renderScoreBoard({ currentUser: user });

      expect(screen.getByText('Placar Geral')).toBeInTheDocument();
      expect(screen.getByText('Ana')).toBeInTheDocument();
      expect(screen.getByText('Bia')).toBeInTheDocument();
      expect(screen.getAllByText('0')).toHaveLength(2);
    });
  });

  describe('when the signed user plays the match', () => {
    it('offers the player configuration menu', () => {
      renderScoreBoard({ currentUser: user });

      expect(screen.getByRole('button', { name: 'Configurar' })).toBeInTheDocument();
    });

    it('renames the signed user player', async () => {
      const actions = userEvent.setup();
      const { updatePlayer } = renderScoreBoard({ currentUser: user });

      await actions.click(screen.getByRole('button', { name: 'Configurar' }));
      await actions.click(await screen.findByRole('menuitem', { name: 'Renomear Jogador' }));

      const nameField = await screen.findByRole('textbox', { name: 'Nome do Jogador' });

      await actions.clear(nameField);
      await actions.type(nameField, 'Ana Maria');
      await actions.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(updatePlayer).toHaveBeenCalledWith('player-1', { name: 'Ana Maria' });
    });

    it('updates the avatar with the chosen file', async () => {
      const actions = userEvent.setup();
      const { updatePlayer } = renderScoreBoard({ currentUser: user });

      await actions.click(screen.getByRole('button', { name: 'Configurar' }));

      const fileInput = await screen.findByLabelText('Trocar Avatar');

      await actions.upload(fileInput, new File(['avatar'], 'avatar.png', { type: 'image/png' }));

      await waitFor(() => {
        expect(updatePlayer).toHaveBeenCalledWith('player-1', {
          avatar: expect.stringContaining('data:image/png;base64,'),
        });
      });
    });

    describe('when the player confirms leaving the match', () => {
      it('removes the signed user player', async () => {
        const actions = userEvent.setup();
        const { removePlayer } = renderScoreBoard({ currentUser: user });

        await actions.click(screen.getByRole('button', { name: 'Configurar' }));
        await actions.click(await screen.findByRole('menuitem', { name: 'Remover Jogador' }));

        expect(window.confirm).toHaveBeenCalledWith('Tem certeza que deseja se retirar do jogo?');
        expect(removePlayer).toHaveBeenCalledWith('player-1');
      });
    });

    describe('when the player declines leaving the match', () => {
      it('keeps the player in the match', async () => {
        vi.mocked(window.confirm).mockReturnValue(false);

        const actions = userEvent.setup();
        const { removePlayer } = renderScoreBoard({ currentUser: user });

        await actions.click(screen.getByRole('button', { name: 'Configurar' }));
        await actions.click(await screen.findByRole('menuitem', { name: 'Remover Jogador' }));

        expect(removePlayer).not.toHaveBeenCalled();
      });
    });
  });

  describe('when the signed user does not play the match', () => {
    it('hides the player configuration menu', () => {
      renderScoreBoard({ currentUser: { id: 'user-9', name: 'Caio', avatar: 'caio.svg' } });

      expect(screen.queryByRole('button', { name: 'Configurar' })).not.toBeInTheDocument();
    });
  });

  describe('when nobody is signed in', () => {
    it('hides the player configuration menu', () => {
      renderScoreBoard({});

      expect(screen.queryByRole('button', { name: 'Configurar' })).not.toBeInTheDocument();
    });
  });
});
