import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useMatch } from '~/helpers';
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

function renderScoringView() {
  const match = buildMatch({
    players: [
      buildPlayer({ id: 'player-1', name: 'Ana' }),
      buildPlayer({ id: 'player-2', name: 'Bia', avatar: 'bia.svg', order: 2 }),
    ],
  });
  const hand = buildHand({
    cardsPerHand: 3,
    logs: [
      buildHandLog({ id: 'log-1', player: 'player-1', bid: 1, tricksWon: 0 }),
      buildHandLog({ id: 'log-2', player: 'player-2', bid: 2, tricksWon: 0 }),
    ],
  });
  const matchContext = buildMatchValue({
    activeMatch: match,
    activeHand: hand,
    activeMatchPlayers: match.players,
    activeMatchHands: [hand],
  });

  vi.mocked(useMatch).mockReturnValue(matchContext);

  const { container } = render(<ReportingTricksView />);

  return { container, hand, matchContext };
}

describe('ReportingTricksView', () => {
  describe('when it is rendered', () => {
    it('shows each player bid and the sum of the bids', () => {
      const { container } = renderScoringView();

      expect(screen.getByLabelText('Palpite de Ana: 1')).toBeInTheDocument();
      expect(screen.getByLabelText('Palpite de Bia: 2')).toBeInTheDocument();
      expect(container).toHaveTextContent('Total de apostas: 3');
    });
  });

  describe('when the tricks won of a player change', () => {
    it('saves the new tricks won of that player', async () => {
      const user = userEvent.setup();
      const { hand, matchContext } = renderScoringView();
      const buttons = screen.getAllByRole('button');

      // Each row renders a decrement and an increment wrapper; the increment is the
      // last `role="button"` of its row of four button elements.
      await user.click(buttons[3]);

      expect(matchContext.updateLog).toHaveBeenCalledWith('log-1', {
        ...hand.logs[0],
        tricksWon: 1,
      });
    });
  });
});
