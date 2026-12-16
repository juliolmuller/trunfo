import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { MatchContext, type MatchContextProps } from '~/contexts';
import { type Hand, type Player } from '~/models';
import { buildHand, buildPlayer } from '~/test/factories';

import { PrepareHandDialog } from './PrepareHandDialog';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

const players = [
  buildPlayer({ id: 'player-1', name: 'Ana', order: 1 }),
  buildPlayer({ id: 'player-2', name: 'Bia', order: 2 }),
  buildPlayer({ id: 'player-3', name: 'Caio', order: 3 }),
];

function renderDialog(hands: Hand[] = [], matchPlayers: Player[] = players) {
  const createHand = vi.fn();
  const onClose = vi.fn();
  const context = {
    activeMatchHands: hands,
    activeMatchPlayers: matchPlayers,
    createHand,
  } as unknown as MatchContextProps;

  render(
    <MatchContext value={context}>
      <PrepareHandDialog open onClose={onClose} />
    </MatchContext>,
  );

  return { createHand, onClose };
}

function DialogLauncher(): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Nova Partida
      </button>
      <PrepareHandDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function renderLauncher(createHand = vi.fn()) {
  const context = {
    activeMatchHands: [],
    activeMatchPlayers: players,
    createHand,
  } as unknown as MatchContextProps;

  render(
    <MatchContext value={context}>
      <DialogLauncher />
    </MatchContext>,
  );

  return { createHand };
}

async function changeFormValues(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox', { name: 'Primeiro jogador' }));
  await user.click(await screen.findByRole('option', { name: 'Caio' }));
  await user.type(screen.getByRole('textbox'), '{ArrowUp}{ArrowUp}');
}

describe('PrepareHandDialog', () => {
  describe('when it opens with the default values', () => {
    it('enables the button to register the bids', () => {
      renderDialog();

      expect(screen.getByRole('button', { name: 'Registrar Apostas' })).toBeEnabled();
    });
  });

  describe('when there is no previous hand', () => {
    it('suggests the first player of the match', () => {
      renderDialog();

      expect(screen.getByRole('combobox', { name: 'Primeiro jogador' })).toHaveTextContent('Ana');
    });
  });

  describe('when the previous hand started with the first player', () => {
    it('suggests the next player in the order', () => {
      renderDialog([buildHand({ leadPlayer: 'player-1' })]);

      expect(screen.getByRole('combobox', { name: 'Primeiro jogador' })).toHaveTextContent('Bia');
    });
  });

  describe('when the previous hand started with the last player', () => {
    it('wraps the suggestion back to the first player', () => {
      renderDialog([buildHand({ leadPlayer: 'player-3' })]);

      expect(screen.getByRole('combobox', { name: 'Primeiro jogador' })).toHaveTextContent('Ana');
    });
  });

  describe('when registering the bids', () => {
    it('does not create a hand when Enter is pressed on an invalid form', async () => {
      const user = userEvent.setup();
      const { createHand } = renderDialog([], []);

      await user.type(screen.getByRole('textbox'), '{Enter}');

      expect(createHand).not.toHaveBeenCalled();
    });

    it('keeps the chosen values when creating the hand fails', async () => {
      const user = userEvent.setup();
      const createHand = vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(undefined);

      renderLauncher(createHand);
      await user.click(screen.getByRole('button', { name: 'Nova Partida' }));
      await changeFormValues(user);
      await user.click(screen.getByRole('button', { name: 'Registrar Apostas' }));
      await user.click(screen.getByRole('button', { name: 'Registrar Apostas' }));

      expect(createHand).toHaveBeenCalledTimes(2);
      expect(createHand).toHaveBeenLastCalledWith({ leadPlayer: 'player-3', cardsPerHand: 3 });
    });

    it('creates a hand with the suggested lead player and card count', async () => {
      const user = userEvent.setup();
      const { createHand } = renderDialog();

      await user.click(screen.getByRole('button', { name: 'Registrar Apostas' }));

      expect(createHand).toHaveBeenCalledWith({
        leadPlayer: 'player-1',
        cardsPerHand: 1,
      });
    });

    it('uses the lead player chosen by the user', async () => {
      const user = userEvent.setup();
      const { createHand } = renderDialog();

      await user.click(screen.getByRole('combobox', { name: 'Primeiro jogador' }));
      await user.click(await screen.findByRole('option', { name: 'Bia' }));
      await user.click(screen.getByRole('button', { name: 'Registrar Apostas' }));

      expect(createHand).toHaveBeenCalledWith({
        leadPlayer: 'player-2',
        cardsPerHand: 1,
      });
    });
  });

  describe('when the user cancels', () => {
    it('closes the dialog', async () => {
      const user = userEvent.setup();
      const { onClose } = renderDialog();

      await user.click(screen.getByRole('button', { name: 'Cancelar' }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe('when the dialog is reopened after being dismissed', () => {
    it.each([
      [
        'clicking "Cancelar"',
        (user: ReturnType<typeof userEvent.setup>) =>
          user.click(screen.getByRole('button', { name: 'Cancelar' })),
      ],
      ['pressing Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
    ])('resets the form to its default values after %s', async (_, dismiss) => {
      const user = userEvent.setup();
      const { createHand } = renderLauncher();

      await user.click(screen.getByRole('button', { name: 'Nova Partida' }));
      await changeFormValues(user);
      await dismiss(user);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await user.click(screen.getByRole('button', { name: 'Nova Partida' }));
      await user.click(screen.getByRole('button', { name: 'Registrar Apostas' }));

      expect(createHand).toHaveBeenCalledWith({ leadPlayer: 'player-1', cardsPerHand: 1 });
    });
  });
});
