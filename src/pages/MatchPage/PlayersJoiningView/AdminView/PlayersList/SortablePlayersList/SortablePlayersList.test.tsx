import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useMatch } from '~/helpers';
import { buildMatchValue } from '~/test/context-mocks';
import { buildPlayer } from '~/test/factories';

import { SortablePlayersList } from './SortablePlayersList';

vi.mock('~/helpers', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useMatch: vi.fn(),
  };
});

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

const players = [
  buildPlayer({ id: 'player-1', name: 'Ana' }),
  buildPlayer({ id: 'player-2', name: 'Bia', avatar: 'bia.svg', order: 2 }),
];

async function renderPlayersList() {
  const matchContext = buildMatchValue({ activeMatchPlayers: players });

  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<SortablePlayersList players={players} />);

  // The droppable list only mounts after the first animation frame.
  await screen.findByText('Ana');

  return matchContext;
}

async function openPlayerMenu(actions: UserEvent, playerId: string): Promise<void> {
  const optionButton = await waitFor(() => {
    const element = document.getElementById(`player-${playerId}-options`);

    if (!element) {
      throw new Error(`Options button for ${playerId} is not available.`);
    }

    return element;
  });

  await actions.click(optionButton);
}

describe('SortablePlayersList', () => {
  beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  describe('when it is rendered', () => {
    it('lists every player in the given order', async () => {
      await renderPlayersList();

      const names = screen.getAllByRole('listitem').map((item) => item.textContent);

      expect(names).toEqual(['Ana', 'Bia']);
    });
  });

  describe('when the owner renames a player', () => {
    it('stores the new name', async () => {
      const actions = userEvent.setup();
      const { updatePlayer } = await renderPlayersList();

      await openPlayerMenu(actions, 'player-1');
      await actions.click(await screen.findByRole('menuitem', { name: 'Renomear Jogador' }));

      const nameField = await screen.findByRole('textbox', { name: 'Nome do Jogador' });

      await actions.clear(nameField);
      await actions.type(nameField, 'Ana Maria');
      await actions.click(screen.getByRole('button', { name: 'Salvar' }));

      expect(updatePlayer).toHaveBeenCalledWith('player-1', { name: 'Ana Maria' });
    });
  });

  describe('when the owner removes a player', () => {
    it('asks for confirmation before removing', async () => {
      const actions = userEvent.setup();
      const { removePlayer } = await renderPlayersList();

      await openPlayerMenu(actions, 'player-2');
      await actions.click(await screen.findByRole('menuitem', { name: 'Remover Jogador' }));

      expect(window.confirm).toHaveBeenCalledWith(
        'Tem certeza que deseja remover o(a) jogador(a) "Bia"?',
      );
      expect(removePlayer).toHaveBeenCalledWith('player-2');
    });

    describe('when the owner declines', () => {
      it('keeps the player in the match', async () => {
        vi.mocked(window.confirm).mockReturnValue(false);

        const actions = userEvent.setup();
        const { removePlayer } = await renderPlayersList();

        await openPlayerMenu(actions, 'player-2');
        await actions.click(await screen.findByRole('menuitem', { name: 'Remover Jogador' }));

        expect(removePlayer).not.toHaveBeenCalled();
      });
    });
  });
});
