import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAuth, useMatch } from '~/helpers';
import { type Match, type User } from '~/models';
import { buildAuthValue, buildMatchValue } from '~/test/context-mocks';
import { buildMatch, buildPlayer } from '~/test/factories';

import { PlayersJoiningView } from './PlayersJoiningView';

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

function buildJoiningMatch(): Match {
  return buildMatch({
    key: 'ABC123',
    players: [buildPlayer({ id: 'player-1', userId: 'user-1' })],
  });
}

function renderJoiningView({ match, user }: { match: Match; user?: User }) {
  const matchContext = buildMatchValue({
    activeMatch: match,
    activeMatchPlayers: match.players,
  });

  vi.mocked(useAuth).mockReturnValue(buildAuthValue(user));
  vi.mocked(useMatch).mockReturnValue(matchContext);

  render(<PlayersJoiningView match={match} />);
}

describe('PlayersJoiningView', () => {
  describe('when the signed user owns the match', () => {
    it('shows the share key so the owner can invite players', async () => {
      renderJoiningView({ match: buildJoiningMatch(), user: owner });

      expect(await screen.findByText('ABC123')).toBeInTheDocument();
      expect(screen.getByText('Chave do Jogo:')).toBeInTheDocument();
    });
  });

  describe('when the signed user does not own the match', () => {
    it('waits for the hand to be prepared instead of showing the admin tools', () => {
      renderJoiningView({ match: buildJoiningMatch(), user: otherUser });

      expect(screen.getByText('Placar Geral')).toBeInTheDocument();
      expect(screen.queryByText('Chave do Jogo:')).not.toBeInTheDocument();
    });
  });
});
