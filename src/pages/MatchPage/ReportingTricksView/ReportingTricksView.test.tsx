import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useMatch } from '~/helpers';
import { type HandLog, MatchStatus } from '~/models';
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

const defaultLogs = [
  buildHandLog({ id: 'log-1', player: 'player-1', bid: 2, tricksWon: 0 }),
  buildHandLog({ id: 'log-2', player: 'player-2', bid: 1, tricksWon: 0 }),
];

function renderReportingTricksView(logs: HandLog[] = defaultLogs) {
  const match = buildMatch({
    status: MatchStatus.REPORTING_TRICKS,
    players: [
      buildPlayer({ id: 'player-1', name: 'Ana' }),
      buildPlayer({ id: 'player-2', name: 'Bia', avatar: 'bia.svg', order: 2 }),
    ],
  });
  const hand = buildHand({
    cardsPerHand: 3,
    logs,
  });
  const matchContext = buildMatchValue({
    activeMatch: match,
    activeHand: hand,
    activeMatchPlayers: match.players,
    activeMatchHands: [hand],
  });

  vi.mocked(useMatch).mockReturnValue(matchContext);

  const { container } = render(<ReportingTricksView />);

  return { ...matchContext, container };
}

describe('ReportingTricksView', () => {
  describe('when it is rendered', () => {
    it('shows each player bid and the sum of the bids', () => {
      const { container } = renderReportingTricksView();

      expect(screen.getByText('Palpite: 2')).toBeInTheDocument();
      expect(screen.getByText('Palpite: 1')).toBeInTheDocument();
      expect(container).toHaveTextContent('Total de apostas: 3');
    });

    it('shows a bid sum of zero when every player bid zero', () => {
      const { container } = renderReportingTricksView([
        buildHandLog({ id: 'log-1', player: 'player-1', bid: 0, tricksWon: 0 }),
        buildHandLog({ id: 'log-2', player: 'player-2', bid: 0, tricksWon: 0 }),
      ]);

      expect(container).toHaveTextContent('Total de apostas: 0');
    });

    it('shows a bid sum of zero when the hand has no records', () => {
      const { container } = renderReportingTricksView([]);

      expect(container).toHaveTextContent('Total de apostas: 0');
    });
  });

  describe('when a player changes their tricks won', () => {
    it('stores only the changed record, leaving the rest of the hand untouched', async () => {
      const user = userEvent.setup();
      const { updateHand, updateLog } = renderReportingTricksView();

      await user.click(screen.getByRole('button', { name: 'Aumentar Ana' }));

      expect(updateLog).toHaveBeenCalledWith('log-1', { tricksWon: 1 });
      expect(updateHand).not.toHaveBeenCalled();
    });
  });
});
