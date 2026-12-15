import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useMatch } from '~/helpers';
import { MatchStatus } from '~/models';
import { buildMatchValue } from '~/test/context-mocks';
import { buildHand, buildHandLog, buildMatch, buildPlayer } from '~/test/factories';

import { ReportingTricksView } from './ReportingTricksView';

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

function renderReportingTricksView() {
  const match = buildMatch({
    status: MatchStatus.REPORTING_TRICKS,
    players: [buildPlayer({ id: 'player-1', name: 'Ana' })],
  });
  const hand = buildHand({
    cardsPerHand: 3,
    logs: [buildHandLog({ id: 'log-1', player: 'player-1', bid: 2, tricksWon: 0 })],
  });
  const matchContext = buildMatchValue({
    activeMatch: match,
    activeHand: hand,
    activeMatchPlayers: match.players,
    activeMatchHands: [hand],
  });

  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<ReportingTricksView />);

  return matchContext;
}

describe('ReportingTricksView', () => {
  describe('when a player changes their tricks won', () => {
    it('stores only the changed record, leaving the rest of the hand untouched', async () => {
      const user = userEvent.setup();
      const { updateHand, updateLog } = renderReportingTricksView();
      const incrementButton = screen.getAllByRole('button')[3];

      await user.click(incrementButton);

      expect(updateLog).toHaveBeenCalledWith('log-1', { tricksWon: 1 });
      expect(updateHand).not.toHaveBeenCalled();
    });
  });
});
