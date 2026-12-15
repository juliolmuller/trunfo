import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { buildHandLog, buildPlayer } from '~/test/factories';

import { HandScoreBoard } from './HandScoreBoard';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

interface RenderOptions {
  error?: string;
  status?: 'betting' | 'scoring';
}

function renderBoard({ error, status = 'betting' }: RenderOptions = {}) {
  const onChange = vi.fn();
  const onDone = vi.fn();
  const onCancel = vi.fn();
  const onFinish = vi.fn();
  const players = [
    buildPlayer({ id: 'player-1', name: 'Ana', order: 1 }),
    buildPlayer({ id: 'player-2', name: 'Bia', order: 2 }),
  ];
  const logs = [
    buildHandLog({ id: 'log-1', player: 'player-1', bid: 1 }),
    buildHandLog({ id: 'log-2', player: 'player-2', bid: 2 }),
  ];

  const { container } = render(
    <HandScoreBoard
      bidSum={3}
      cardsPerHand={3}
      error={error}
      logs={logs}
      players={players}
      status={status}
      title="Registrando Apostas"
      onCancel={onCancel}
      onChange={onChange}
      onDone={onDone}
      onFinish={onFinish}
    />,
  );

  // Each row renders a decrement and an increment wrapper; the increment is the
  // last `role="button"` of its row of four button elements.
  const buttons = screen.getAllByRole('button');

  return {
    container,
    onChange,
    onDone,
    onCancel,
    onFinish,
    players,
    logs,
    firstIncrementButton: buttons[3],
    secondIncrementButton: buttons[7],
  };
}

describe('HandScoreBoard', () => {
  describe('when it is rendered', () => {
    it('shows the title, the players and the hand summary', () => {
      const { container } = renderBoard();

      expect(screen.getByText('Registrando Apostas')).toBeInTheDocument();
      expect(screen.getByText('Ana')).toBeInTheDocument();
      expect(screen.getByText('Bia')).toBeInTheDocument();
      expect(container).toHaveTextContent('Número de rodadas: 3');
      expect(container).toHaveTextContent('Total de apostas: 3');
    });
  });

  describe('when a player changes a value', () => {
    it('reports the change and the next player in the rotation', async () => {
      const user = userEvent.setup();
      const { onChange, onDone, players, logs, firstIncrementButton } = renderBoard();

      await user.click(firstIncrementButton);

      expect(onChange).toHaveBeenCalledWith({
        log: { ...logs[0], bid: 2 },
        player: players[0],
      });
      expect(onDone).toHaveBeenCalledWith({
        log: { ...logs[0], bid: 2 },
        player: players[0],
        nextPlayer: players[1],
      });
    });

    it('wraps the rotation back to the first player', async () => {
      const user = userEvent.setup();
      const { onDone, players, secondIncrementButton } = renderBoard();

      await user.click(secondIncrementButton);

      expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ nextPlayer: players[0] }));
    });
  });

  describe('when the hand has no validation error', () => {
    it('finishes the hand when the start button is used', async () => {
      const user = userEvent.setup();
      const { onFinish } = renderBoard();

      await user.click(screen.getByRole('button', { name: 'Iniciar Partida' }));

      expect(onFinish).toHaveBeenCalledOnce();
    });
  });

  describe('when the hand has a validation error', () => {
    it('shows the error instead of finishing the hand', async () => {
      const user = userEvent.setup();
      const error = 'A soma das apostas deve ser diferente do número de rodadas';
      const { onFinish } = renderBoard({ error });

      // MUI Tooltip exposes the error as the button's accessible name.
      const startButton = screen.getByRole('button', { name: error });

      await user.click(startButton);

      expect(onFinish).not.toHaveBeenCalled();
      expect(await screen.findByRole('tooltip')).toHaveTextContent(error);
    });
  });

  describe('when the user cancels the hand', () => {
    it('reports the cancellation', async () => {
      const user = userEvent.setup();
      const { onCancel } = renderBoard();

      await user.click(screen.getByRole('button', { name: 'Cancelar Partida' }));

      expect(onCancel).toHaveBeenCalledOnce();
    });
  });
});
