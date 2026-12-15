import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useMatch } from '~/helpers';
import { BidSumRule, type Hand, type HandLog, type Match } from '~/models';
import { buildMatchValue } from '~/test/context-mocks';
import { buildHand, buildHandLog, buildMatch, buildPlayer } from '~/test/factories';

import { PlayersBiddingView } from './PlayersBiddingView';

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

function buildBiddingMatch(overrides: Partial<Match> = {}): Match {
  return buildMatch({
    players: [
      buildPlayer({ id: 'player-1', name: 'Ana' }),
      buildPlayer({ id: 'player-2', name: 'Bia', avatar: 'bia.svg', order: 2 }),
    ],
    ...overrides,
  });
}

function buildBiddingHand(logs: HandLog[], overrides: Partial<Hand> = {}): Hand {
  return buildHand({ cardsPerHand: 3, logs, ...overrides });
}

function renderBiddingView({ hand, match }: { hand: Hand; match: Match }) {
  const matchContext = buildMatchValue({
    activeMatch: match,
    activeHand: hand,
    activeMatchPlayers: match.players,
    activeMatchHands: [hand],
  });

  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<PlayersBiddingView />);

  return matchContext;
}

const zeroedLogs = [
  buildHandLog({ id: 'log-1', player: 'player-1', bid: 0 }),
  buildHandLog({ id: 'log-2', player: 'player-2', bid: 0 }),
];

describe('PlayersBiddingView', () => {
  describe('when the bid sum rule is not restricted', () => {
    it('allows the hand to start', async () => {
      const user = userEvent.setup();
      const { startHand } = renderBiddingView({
        match: buildBiddingMatch({ bidSumRule: BidSumRule.FREE }),
        hand: buildBiddingHand(zeroedLogs),
      });

      await user.click(screen.getByRole('button', { name: 'Iniciar Partida' }));

      expect(startHand).toHaveBeenCalledOnce();
    });
  });

  describe('when the bids must equal the number of rounds', () => {
    it('warns when the bids do not add up to the rounds', () => {
      renderBiddingView({
        match: buildBiddingMatch({ bidSumRule: BidSumRule.MUST_EQUAL }),
        hand: buildBiddingHand(zeroedLogs),
      });

      expect(
        screen.getByRole('button', {
          name: 'O número de apostas deve ser equivalente ao número de rodadas',
        }),
      ).toBeInTheDocument();
    });

    it('allows the hand to start when the bids add up to the rounds', () => {
      renderBiddingView({
        match: buildBiddingMatch({ bidSumRule: BidSumRule.MUST_EQUAL }),
        hand: buildBiddingHand([
          buildHandLog({ id: 'log-1', player: 'player-1', bid: 2 }),
          buildHandLog({ id: 'log-2', player: 'player-2', bid: 1 }),
        ]),
      });

      expect(screen.getByRole('button', { name: 'Iniciar Partida' })).toBeInTheDocument();
    });
  });

  describe('when the bids must differ from the number of rounds', () => {
    it('warns when the bids add up to the rounds', () => {
      renderBiddingView({
        match: buildBiddingMatch({ bidSumRule: BidSumRule.MUST_NOT_EQUAL }),
        hand: buildBiddingHand([
          buildHandLog({ id: 'log-1', player: 'player-1', bid: 2 }),
          buildHandLog({ id: 'log-2', player: 'player-2', bid: 1 }),
        ]),
      });

      expect(
        screen.getByRole('button', {
          name: 'O número de apostas deve ser diferente do número de rodadas',
        }),
      ).toBeInTheDocument();
    });

    it('allows the hand to start when the bids differ from the rounds', async () => {
      const user = userEvent.setup();
      const { startHand } = renderBiddingView({
        match: buildBiddingMatch({ bidSumRule: BidSumRule.MUST_NOT_EQUAL }),
        hand: buildBiddingHand(zeroedLogs),
      });

      await user.click(screen.getByRole('button', { name: 'Iniciar Partida' }));

      expect(startHand).toHaveBeenCalledOnce();
    });
  });

  describe('when a player changes a bid', () => {
    it('stores the updated log', async () => {
      const user = userEvent.setup();
      const { updateLog } = renderBiddingView({
        match: buildBiddingMatch({ bidSumRule: BidSumRule.MUST_NOT_EQUAL }),
        hand: buildBiddingHand(zeroedLogs),
      });
      const incrementButton = screen.getAllByRole('button')[3];

      await user.click(incrementButton);

      expect(updateLog).toHaveBeenCalledWith('log-1', {
        ...zeroedLogs[0],
        bid: 1,
      });
    });
  });

  describe('when the hand is cancelled', () => {
    it('aborts the current hand', async () => {
      const user = userEvent.setup();
      const { abortHand } = renderBiddingView({
        match: buildBiddingMatch(),
        hand: buildBiddingHand(zeroedLogs),
      });

      await user.click(screen.getByRole('button', { name: 'Cancelar Partida' }));

      expect(abortHand).toHaveBeenCalledOnce();
    });
  });
});
