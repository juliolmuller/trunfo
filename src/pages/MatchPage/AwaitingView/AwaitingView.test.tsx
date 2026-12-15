import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useAuth, useMatch } from '~/helpers';
import { type Match, type User } from '~/models';
import { buildAuthValue, buildMatchValue } from '~/test/context-mocks';
import { buildMatch, buildPlayer } from '~/test/factories';

import { AwaitingView } from './AwaitingView';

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

const owner: User = { id: 'user-1', name: 'Ana', avatar: 'ana.svg' };
const otherUser: User = { id: 'user-2', name: 'Bia', avatar: 'bia.svg' };

function renderAwaitingView({ match, user }: { match: Match; user?: User }) {
  const matchContext = buildMatchValue({
    activeMatch: match,
    activeMatchPlayers: match.players,
    activeMatchHands: match.hands,
  });

  vi.mocked(useAuth).mockReturnValue(buildAuthValue(user));
  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<AwaitingView match={match} />);

  return matchContext;
}

function buildMatchWithPlayers(overrides: Partial<Match> = {}): Match {
  return buildMatch({
    players: [
      buildPlayer({ id: 'player-1', name: 'Ana' }),
      buildPlayer({ id: 'player-2', name: 'Bia', avatar: 'bia.svg', order: 2 }),
    ],
    ...overrides,
  });
}

describe('AwaitingView', () => {
  describe('when it is rendered', () => {
    it('shows the general scoreboard with every player', () => {
      renderAwaitingView({ match: buildMatchWithPlayers(), user: owner });

      expect(screen.getByText('Placar Geral')).toBeInTheDocument();
      expect(screen.getByText('Ana')).toBeInTheDocument();
      expect(screen.getByText('Bia')).toBeInTheDocument();
    });
  });

  describe('when the signed user owns the match', () => {
    it('offers to prepare a new hand and to end the match', () => {
      renderAwaitingView({ match: buildMatchWithPlayers(), user: owner });

      expect(screen.getByRole('button', { name: 'Nova Partida' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Encerrar Jogo' })).toBeInTheDocument();
    });

    it('ends the match when the owner asks to', async () => {
      const user = userEvent.setup();
      const matchContext = renderAwaitingView({
        match: buildMatchWithPlayers(),
        user: owner,
      });

      await user.click(screen.getByRole('button', { name: 'Encerrar Jogo' }));

      expect(matchContext.endMatch).toHaveBeenCalledOnce();
    });

    it('reopens the match to players when the owner asks to change them', async () => {
      const user = userEvent.setup();
      const matchContext = renderAwaitingView({
        match: buildMatchWithPlayers(),
        user: owner,
      });

      await user.click(screen.getByRole('button', { name: 'Alterar Jogadores' }));

      expect(matchContext.reopenPlayersJoining).toHaveBeenCalledOnce();
    });

    it('opens the hand setup when the owner prepares a new hand', async () => {
      const user = userEvent.setup();

      renderAwaitingView({ match: buildMatchWithPlayers(), user: owner });

      await user.click(screen.getByRole('button', { name: 'Nova Partida' }));

      expect(await screen.findByText('Configurar a próxima partida')).toBeInTheDocument();
    });
  });

  describe('when the signed user does not own the match', () => {
    it('hides the owner controls', () => {
      renderAwaitingView({ match: buildMatchWithPlayers(), user: otherUser });

      expect(screen.queryByRole('button', { name: 'Nova Partida' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Encerrar Jogo' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Alterar Jogadores' })).not.toBeInTheDocument();
    });
  });

  describe('when nobody is signed in', () => {
    it('hides the owner controls', () => {
      renderAwaitingView({ match: buildMatchWithPlayers() });

      expect(screen.queryByRole('button', { name: 'Nova Partida' })).not.toBeInTheDocument();
    });
  });
});
