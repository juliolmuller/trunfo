import { act, renderHook } from '@testing-library/react';
import { type Location, MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Match, MatchStatus, ScoringMode, type User } from '~/models';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';

import { AuthContext, type AuthContextProps } from './auth.context';
import { MatchProvider, useMatch } from './match.context';

const matchServiceMock = vi.hoisted(() => ({
  connectToMatch: vi.fn(),
  findMatchByKey: vi.fn(),
  createMatch: vi.fn(),
  updateMatch: vi.fn(),
  addSignedUser: vi.fn(),
  addOfflinePlayer: vi.fn(),
  updatePlayer: vi.fn(),
  removePlayer: vi.fn(),
  reorderPlayers: vi.fn(),
  createHand: vi.fn(),
  updateHand: vi.fn(),
  destroyHand: vi.fn(),
  updateHandLog: vi.fn(),
}));

vi.mock('~/services', () => ({ matchService: matchServiceMock }));
vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

let currentLocation: Location | undefined;

function LocationProbe() {
  currentLocation = useLocation();

  return null;
}

function buildAuthValue(user?: User): AuthContextProps {
  return {
    isAuthenticated: Boolean(user),
    isLoading: false,
    user,
    signInWithFacebook: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
  };
}

function renderMatchContext({ user }: { user?: User } = {}) {
  let onMatchChange: ((match: Match) => void) | undefined;

  matchServiceMock.connectToMatch.mockImplementation(
    (_matchId: string, handler: (match: Match) => void) => {
      onMatchChange = handler;

      return vi.fn();
    },
  );

  const view = renderHook(() => useMatch(), {
    wrapper: ({ children }) => (
      <MemoryRouter>
        <LocationProbe />
        <AuthContext value={buildAuthValue(user)}>
          <MatchProvider>{children}</MatchProvider>
        </AuthContext>
      </MemoryRouter>
    ),
  });

  function connect(match: Match): void {
    act(() => view.result.current.connectToMatch(match.id));
    act(() => onMatchChange?.(match));
  }

  return { ...view, connect, getLocation: () => currentLocation };
}

describe('MatchProvider', () => {
  beforeEach(() => {
    currentLocation = undefined;
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  describe('when a match is connected', () => {
    it('exposes the match, its players and its hands', () => {
      const players = [buildPlayer()];
      const hands = [buildHand()];
      const match = buildMatch({ players, hands });
      const { result, connect } = renderMatchContext();

      connect(match);

      expect(result.current.activeMatch).toBe(match);
      expect(result.current.activeMatchPlayers).toBe(players);
      expect(result.current.activeMatchHands).toBe(hands);
    });
  });

  describe('when the match has multiple hands', () => {
    it('exposes the most recently created hand as the active one', () => {
      const olderHand = buildHand({
        id: 'hand-older',
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      });
      const newerHand = buildHand({
        id: 'hand-newer',
        createdAt: new Date('2026-01-01T11:00:00.000Z'),
      });
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ hands: [olderHand, newerHand] }));

      expect(result.current.activeHand).toBe(newerHand);
    });
  });

  describe('when the match has no hands', () => {
    it('exposes no active hand', () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ hands: [] }));

      expect(result.current.activeHand).toBeUndefined();
    });
  });

  describe('calculateHandScore', () => {
    describe('when the match uses standard scoring', () => {
      it('delegates to the standard score rule', () => {
        const { result, connect } = renderMatchContext();

        connect(buildMatch({ scoringMode: ScoringMode.STANDARD, zeroBidScores: false }));

        expect(result.current.calculateHandScore(3, 3)).toBe(30);
        expect(result.current.calculateHandScore(3, 1)).toBe(-20);
        expect(result.current.calculateHandScore(0, 0)).toBe(0);
      });

      it('scores zero bids when the match enables it', () => {
        const { result, connect } = renderMatchContext();

        connect(buildMatch({ scoringMode: ScoringMode.STANDARD, zeroBidScores: true }));

        expect(result.current.calculateHandScore(0, 0)).toBe(5);
      });
    });

    describe('when the match uses simplified scoring', () => {
      it('delegates to the simplified score rule', () => {
        const { result, connect } = renderMatchContext();

        connect(buildMatch({ scoringMode: ScoringMode.SIMPLIFIED }));

        expect(result.current.calculateHandScore(2, 2)).toBe(10);
        expect(result.current.calculateHandScore(2, 1)).toBe(-10);
      });
    });

    describe('when no match is connected', () => {
      it('reports the misuse and returns zero', () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { result } = renderMatchContext();

        expect(result.current.calculateHandScore(1, 1)).toBe(0);
        expect(consoleError).toHaveBeenCalledWith(
          'Method "calculateHandScore" called without a match.',
        );
      });
    });
  });
});

async function runCommand(callback: () => Promise<void>): Promise<void> {
  await act(async () => {
    await callback();
  });
}

describe('MatchProvider commands', () => {
  beforeEach(() => {
    currentLocation = undefined;
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  describe('findMatchByKey', () => {
    describe('when the key matches a match accepting players', () => {
      it('navigates to the match keeping the key as hash', async () => {
        matchServiceMock.findMatchByKey.mockResolvedValue('match-9');

        const { result, getLocation } = renderMatchContext();

        await runCommand(() => result.current.findMatchByKey('ABC123'));

        expect(matchServiceMock.findMatchByKey).toHaveBeenCalledWith('ABC123');
        expect(getLocation()).toMatchObject({
          pathname: '/match/match-9',
          hash: '#ABC123',
        });
      });
    });

    describe('when no match is found for the key', () => {
      it('alerts the user and stays on the current page', async () => {
        matchServiceMock.findMatchByKey.mockRejectedValue(new Error('not found'));

        const { result, getLocation } = renderMatchContext();

        await runCommand(() => result.current.findMatchByKey('ABC123'));

        expect(window.alert).toHaveBeenCalledWith('Nenhum jogo encontrado!');
        expect(getLocation()?.pathname).toBe('/');
      });
    });
  });

  describe('when a match is connected', () => {
    it('forwards match updates to the connection', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1' }));

      await runCommand(() => result.current.updateMatch({ name: 'Novo nome' }));

      expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
        name: 'Novo nome',
      });
    });

    it('forwards player commands to the connection', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1' }));

      await runCommand(() => result.current.addOfflinePlayer('Bia'));
      await runCommand(() => result.current.updatePlayer('player-1', { name: 'Ana' }));
      await runCommand(() => result.current.removePlayer('player-1'));
      await runCommand(() => result.current.reorderPlayers(['player-1', 'player-2']));

      expect(matchServiceMock.addOfflinePlayer).toHaveBeenCalledWith('match-1', 'Bia');
      expect(matchServiceMock.updatePlayer).toHaveBeenCalledWith('match-1', 'player-1', {
        name: 'Ana',
      });
      expect(matchServiceMock.removePlayer).toHaveBeenCalledWith('match-1', 'player-1');
      expect(matchServiceMock.reorderPlayers).toHaveBeenCalledWith('match-1', [
        'player-1',
        'player-2',
      ]);
    });

    it('moves the match to awaiting when it starts', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1', status: MatchStatus.PLAYERS_JOINING }));

      await runCommand(() => result.current.startMatch());

      expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
        status: MatchStatus.AWAITING,
      });
    });

    it('moves the match back to players joining when the owner reopens it', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1', status: MatchStatus.AWAITING }));

      await runCommand(() => result.current.reopenPlayersJoining());

      expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
        status: MatchStatus.PLAYERS_JOINING,
      });
    });

    describe('when the owner confirms ending the match', () => {
      it('closes the match', async () => {
        const { result, connect } = renderMatchContext();

        connect(buildMatch({ id: 'match-1', name: 'Família' }));

        await runCommand(() => result.current.endMatch());

        expect(window.confirm).toHaveBeenCalledWith(
          'Você realmente deseja encerrar o jogo "Família"?',
        );
        expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
          status: MatchStatus.CLOSED,
        });
      });
    });

    describe('when the owner declines ending the match', () => {
      it('keeps the match untouched', async () => {
        vi.mocked(window.confirm).mockReturnValue(false);

        const { result, connect } = renderMatchContext();

        connect(buildMatch({ id: 'match-1' }));

        await runCommand(() => result.current.endMatch());

        expect(matchServiceMock.updateMatch).not.toHaveBeenCalled();
      });
    });
  });

  describe('when a match is connected', () => {
    it('creates the hand and moves to bidding', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1' }));

      await runCommand(() =>
        result.current.createHand({ leadPlayer: 'player-1', cardsPerHand: 3 }),
      );

      expect(matchServiceMock.createHand).toHaveBeenCalledWith('match-1', {
        leadPlayer: 'player-1',
        cardsPerHand: 3,
      });
      expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
        status: MatchStatus.PLAYERS_BIDDING,
      });
    });

    it('forwards hand and log updates to the active hand', async () => {
      const hand = buildHand({ id: 'hand-1' });
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1', hands: [hand] }));

      await runCommand(() => result.current.updateHand({ cardsPerHand: 5 }));
      await runCommand(() => result.current.updateLog('log-1', { bid: 2 }));

      expect(matchServiceMock.updateHand).toHaveBeenCalledWith('match-1', 'hand-1', {
        cardsPerHand: 5,
      });
      expect(matchServiceMock.updateHandLog).toHaveBeenCalledWith('match-1', 'hand-1', 'log-1', {
        bid: 2,
      });
    });

    it('moves to playing when the hand starts', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1', hands: [buildHand({ id: 'hand-1' })] }));

      await runCommand(() => result.current.startHand());

      expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
        status: MatchStatus.PLAYING,
      });
    });

    describe('when the owner confirms aborting the hand', () => {
      it('returns to awaiting and destroys the hand', async () => {
        const { result, connect } = renderMatchContext();

        connect(buildMatch({ id: 'match-1', hands: [buildHand({ id: 'hand-1' })] }));

        await runCommand(() => result.current.abortHand());

        expect(window.confirm).toHaveBeenCalledWith('Você realmente deseja cancelar essa partida?');
        expect(matchServiceMock.updateMatch).toHaveBeenCalledWith('match-1', {
          status: MatchStatus.AWAITING,
        });
        expect(matchServiceMock.destroyHand).toHaveBeenCalledWith('match-1', 'hand-1');
      });
    });

    describe('when the owner declines aborting the hand', () => {
      it('keeps the hand untouched', async () => {
        vi.mocked(window.confirm).mockReturnValue(false);

        const { result, connect } = renderMatchContext();

        connect(buildMatch({ id: 'match-1', hands: [buildHand({ id: 'hand-1' })] }));

        await runCommand(() => result.current.abortHand());

        expect(matchServiceMock.updateMatch).not.toHaveBeenCalled();
        expect(matchServiceMock.destroyHand).not.toHaveBeenCalled();
      });
    });
  });

  describe('when the match has no active hand', () => {
    it('ignores hand commands', async () => {
      const { result, connect } = renderMatchContext();

      connect(buildMatch({ id: 'match-1', hands: [] }));

      await runCommand(() => result.current.updateHand({ cardsPerHand: 5 }));
      await runCommand(() => result.current.updateLog('log-1', { bid: 2 }));
      await runCommand(() => result.current.startHand());
      await runCommand(() => result.current.abortHand());

      expect(matchServiceMock.updateHand).not.toHaveBeenCalled();
      expect(matchServiceMock.updateHandLog).not.toHaveBeenCalled();
      expect(matchServiceMock.updateMatch).not.toHaveBeenCalled();
    });
  });

  describe('addCurrentUser', () => {
    describe('when the user is not among the players', () => {
      it('adds the signed user to the match', async () => {
        const user: User = { id: 'user-9', name: 'Bia', avatar: 'bia.svg' };
        const { result, connect } = renderMatchContext({ user });

        connect(buildMatch({ id: 'match-1', players: [buildPlayer()] }));

        await runCommand(() => result.current.addCurrentUser());

        expect(matchServiceMock.addSignedUser).toHaveBeenCalledWith('match-1', user);
      });
    });

    describe('when the user already joined the match', () => {
      it('does not add the user twice', async () => {
        const user: User = { id: 'user-9', name: 'Bia', avatar: 'bia.svg' };
        const { result, connect } = renderMatchContext({ user });

        connect(
          buildMatch({
            id: 'match-1',
            players: [buildPlayer({ userId: 'user-9' })],
          }),
        );

        await runCommand(() => result.current.addCurrentUser());

        expect(matchServiceMock.addSignedUser).not.toHaveBeenCalled();
      });
    });

    describe('when nobody is signed in', () => {
      it('does not add a player', async () => {
        const { result, connect } = renderMatchContext();

        connect(buildMatch({ id: 'match-1' }));

        await runCommand(() => result.current.addCurrentUser());

        expect(matchServiceMock.addSignedUser).not.toHaveBeenCalled();
      });
    });
  });

  describe('when no match is connected', () => {
    it('ignores match and player commands', async () => {
      const { result } = renderMatchContext();

      await runCommand(() => result.current.updateMatch({ name: 'Novo nome' }));
      await runCommand(() => result.current.addOfflinePlayer('Bia'));
      await runCommand(() => result.current.updatePlayer('player-1', { name: 'Ana' }));
      await runCommand(() => result.current.removePlayer('player-1'));
      await runCommand(() => result.current.reorderPlayers(['player-1']));
      await runCommand(() =>
        result.current.createHand({ leadPlayer: 'player-1', cardsPerHand: 3 }),
      );

      expect(matchServiceMock.updateMatch).not.toHaveBeenCalled();
      expect(matchServiceMock.addOfflinePlayer).not.toHaveBeenCalled();
      expect(matchServiceMock.updatePlayer).not.toHaveBeenCalled();
      expect(matchServiceMock.removePlayer).not.toHaveBeenCalled();
      expect(matchServiceMock.reorderPlayers).not.toHaveBeenCalled();
      expect(matchServiceMock.createHand).not.toHaveBeenCalled();
    });
  });
});
