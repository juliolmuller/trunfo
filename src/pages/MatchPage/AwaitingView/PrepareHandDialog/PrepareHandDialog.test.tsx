import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('PrepareHandDialog', () => {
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
});
