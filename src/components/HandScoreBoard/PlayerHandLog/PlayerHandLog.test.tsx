import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { buildHandLog, buildPlayer } from '~/test/factories';

import { PlayerHandLog, type PlayerHandLogProps } from './PlayerHandLog';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

function renderLog(overrides: Partial<PlayerHandLogProps> = {}) {
  const onChange = vi.fn();
  const player = buildPlayer();
  const { log: logOverride, ...rest } = overrides;
  const log = logOverride ?? buildHandLog({ bid: 2 });

  render(
    <PlayerHandLog
      log={log}
      player={player}
      status="betting"
      maxBidAndTricksWon={5}
      onChange={onChange}
      {...rest}
    />,
  );

  const buttons = screen.queryAllByRole('button');

  return {
    onChange,
    player,
    log,
    // The increment control is the last `role="button"` wrapper of the single row.
    incrementButton: buttons[buttons.length - 1],
  };
}

describe('PlayerHandLog', () => {
  describe('when it is rendered', () => {
    it('shows the player name and avatar', () => {
      renderLog();

      expect(screen.getByText('Ana')).toBeInTheDocument();
      expect(screen.getByAltText('Avatar for Ana')).toBeInTheDocument();
    });
  });

  describe('when the status is betting', () => {
    it('reports the new bid when the counter changes', async () => {
      const user = userEvent.setup();
      const { onChange, player, log, incrementButton } = renderLog();

      await user.click(incrementButton);

      expect(onChange).toHaveBeenCalledWith({
        log: { ...log, bid: 3 },
        player,
      });
    });
  });

  describe('when the status is scoring', () => {
    it('shows the bid next to the tricks won counter', () => {
      renderLog({ status: 'scoring', log: buildHandLog({ bid: 2, tricksWon: 0 }) });

      expect(screen.getByLabelText('Palpite de Ana: 2')).toHaveTextContent('Palpite: 2');
    });

    it('reports the new tricks won when the counter changes', async () => {
      const user = userEvent.setup();
      const { onChange, player, log, incrementButton } = renderLog({
        status: 'scoring',
        log: buildHandLog({ bid: 2, tricksWon: 0 }),
      });

      expect(screen.getByText('0')).toBeInTheDocument();
      expect(screen.queryByText('2')).not.toBeInTheDocument();

      await user.click(incrementButton);

      expect(onChange).toHaveBeenCalledWith({
        log: { ...log, bid: 2, tricksWon: 1 },
        player,
      });
    });
  });

  describe('when the status is observing', () => {
    it('shows the bid without offering a counter', () => {
      renderLog({ status: 'observing' });

      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.queryByText('Palpite: 2')).not.toBeInTheDocument();
      expect(screen.queryAllByRole('button')).toHaveLength(0);
    });
  });

  describe('when the counter reaches the maximum', () => {
    it('does not report a change', async () => {
      const user = userEvent.setup();
      const { onChange, incrementButton } = renderLog({
        log: buildHandLog({ bid: 5 }),
        maxBidAndTricksWon: 5,
      });

      await user.click(incrementButton);

      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
