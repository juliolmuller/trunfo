import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BidSumRule, MatchStatus, ScoringMode } from '~/models';

import { matchService } from './match.service';

const firebaseMock = vi.hoisted(() => {
  interface Snapshot {
    val: () => unknown;
  }

  interface FakeRef {
    child: (path: string) => FakeRef;
    off: (event: string) => void;
    on: (event: string, handler: (snapshot: Snapshot) => void) => void;
    once: () => Promise<Snapshot>;
    orderByChild: (key: string) => {
      equalTo: (value: string) => { once: () => Promise<Snapshot> };
    };
    push: (value: unknown) => Promise<{ key: string }>;
    remove: () => Promise<void>;
    update: (value: unknown) => Promise<void>;
  }

  const state = {
    snapshot: null as unknown,
    valueHandler: null as ((snapshot: Snapshot) => void) | null,
    pushed: [] as Array<{ path: string; value: unknown }>,
    updated: [] as Array<{ path: string; value: unknown }>,
    removed: [] as string[],
    off: [] as string[],
    queries: [] as Array<{ method: string; value: string }>,
  };

  function makeRef(path: string): FakeRef {
    return {
      child: (childPath) => makeRef(`${path}/${childPath}`),
      on: (event, handler) => {
        if (event === 'value') {
          state.valueHandler = handler;
        }
      },
      off: (event) => state.off.push(event),
      once: async () => ({ val: () => state.snapshot }),
      orderByChild: (key) => {
        state.queries.push({ method: 'orderByChild', value: key });

        return {
          equalTo: (value) => {
            state.queries.push({ method: 'equalTo', value });

            return { once: async () => ({ val: () => state.snapshot }) };
          },
        };
      },
      push: async (value) => {
        state.pushed.push({ path, value });

        return { key: `generated-${state.pushed.length}` };
      },
      update: async (value) => {
        state.updated.push({ path, value });
      },
      remove: async () => {
        state.removed.push(path);
      },
    };
  }

  const database = {
    ref: (path: string) => makeRef(path),
  };
  const auth = {
    currentUser: { uid: 'user-1' },
  };

  function reset(): void {
    state.snapshot = null;
    state.valueHandler = null;
    state.pushed.length = 0;
    state.updated.length = 0;
    state.removed.length = 0;
    state.off.length = 0;
    state.queries.length = 0;
  }

  return { auth, database, reset, state };
});

vi.mock('./firebase', () => ({
  auth: firebaseMock.auth,
  database: firebaseMock.database,
}));

function pushedAt(index: number): Record<string, unknown> {
  return firebaseMock.state.pushed[index].value as Record<string, unknown>;
}

function connectTo(matchId = 'match-1') {
  const handler = vi.fn();

  const unsubscribe = matchService.connectToMatch(matchId, handler);

  return { handler, unsubscribe };
}

describe('matchService', () => {
  beforeEach(() => {
    firebaseMock.reset();
  });

  describe('connectToMatch', () => {
    describe('when the snapshot contains players and hands', () => {
      it('exposes the match with normalized dates, sorted players and rotated logs', () => {
        firebaseMock.state.snapshot = {
          name: 'Jogo de teste',
          key: 'ABC123',
          status: MatchStatus.PLAYING,
          scoringMode: ScoringMode.STANDARD,
          bidSumRule: BidSumRule.FREE,
          zeroBidScores: false,
          createdBy: 'user-1',
          createdAt: '2026-01-01T10:00:00.000Z',
          players: {
            player1: {
              name: 'Bia',
              order: 2,
              addedAt: '2026-01-01T09:02:00.000Z',
              avatar: 'bia.svg',
            },
            player2: {
              name: 'Ana',
              order: 1,
              addedAt: '2026-01-01T09:00:00.000Z',
              avatar: 'ana.svg',
            },
            player3: {
              name: 'Caio',
              order: 2,
              addedAt: '2026-01-01T09:01:00.000Z',
              avatar: 'caio.svg',
            },
          },
          hands: {
            hand1: {
              createdAt: '2026-01-01T09:30:00.000Z',
              cardsPerHand: 3,
              leadPlayer: 'player3',
              logs: {
                log1: { player: 'player1', bid: 1, tricksWon: 0 },
                log2: { player: 'player2', bid: 2, tricksWon: 1 },
                log3: { player: 'player3', bid: 0, tricksWon: 2 },
              },
            },
          },
        };

        const { handler } = connectTo();
        const emitValue = firebaseMock.state.valueHandler!;

        emitValue({ val: () => firebaseMock.state.snapshot });

        const match = handler.mock.calls[0][0];

        expect(match.id).toBe('match-1');
        expect(match.createdAt).toEqual(new Date('2026-01-01T10:00:00.000Z'));
        expect(match.players.map((player: { id: string }) => player.id)).toEqual([
          'player2',
          'player3',
          'player1',
        ]);
        expect(match.players[0].addedAt).toEqual(new Date('2026-01-01T09:00:00.000Z'));
        expect(match.hands[0].id).toBe('hand1');
        expect(match.hands[0].createdAt).toEqual(new Date('2026-01-01T09:30:00.000Z'));
        expect(match.hands[0].logs.map((log: { player: string }) => log.player)).toEqual([
          'player3',
          'player1',
          'player2',
        ]);
      });
    });

    describe('when the players changed after a hand was played', () => {
      it('keeps in each hand only the logs of current players who took part in it', () => {
        firebaseMock.state.snapshot = {
          name: 'Jogo de teste',
          key: 'ABC123',
          status: MatchStatus.AWAITING,
          createdBy: 'user-1',
          createdAt: '2026-01-01T10:00:00.000Z',
          players: {
            player1: { name: 'Ana', order: 1, addedAt: '2026-01-01T09:00:00.000Z' },
            player2: { name: 'Bia', order: 2, addedAt: '2026-01-01T09:01:00.000Z' },
            lateJoiner: { name: 'Caio', order: 3, addedAt: '2026-01-01T09:45:00.000Z' },
          },
          hands: {
            hand1: {
              createdAt: '2026-01-01T09:30:00.000Z',
              cardsPerHand: 1,
              leadPlayer: 'player1',
              logs: {
                log1: { player: 'player1', bid: 1, tricksWon: 1 },
                log2: { player: 'player2', bid: 0, tricksWon: 0 },
                log3: { player: 'removedPlayer', bid: 0, tricksWon: 0 },
              },
            },
          },
        };

        const { handler } = connectTo();

        firebaseMock.state.valueHandler!({ val: () => firebaseMock.state.snapshot });

        const [hand] = handler.mock.calls[0][0].hands;

        expect(hand.logs.map((log: { player: string }) => log.player)).toEqual([
          'player1',
          'player2',
        ]);
      });
    });

    describe('when the lead player of a hand was removed', () => {
      it('keeps the logs of the remaining players in table order', () => {
        firebaseMock.state.snapshot = {
          name: 'Jogo de teste',
          key: 'ABC123',
          status: MatchStatus.AWAITING,
          createdBy: 'user-1',
          createdAt: '2026-01-01T10:00:00.000Z',
          players: {
            player1: { name: 'Ana', order: 1, addedAt: '2026-01-01T09:00:00.000Z' },
            player2: { name: 'Bia', order: 2, addedAt: '2026-01-01T09:01:00.000Z' },
          },
          hands: {
            hand1: {
              createdAt: '2026-01-01T09:30:00.000Z',
              cardsPerHand: 1,
              leadPlayer: 'removedPlayer',
              logs: {
                log1: { player: 'removedPlayer', bid: 1, tricksWon: 1 },
                log2: { player: 'player2', bid: 0, tricksWon: 0 },
                log3: { player: 'player1', bid: 0, tricksWon: 0 },
              },
            },
          },
        };

        const { handler } = connectTo();

        firebaseMock.state.valueHandler!({ val: () => firebaseMock.state.snapshot });

        const [hand] = handler.mock.calls[0][0].hands;

        expect(hand.logs.map((log: { player: string }) => log.player)).toEqual([
          'player1',
          'player2',
        ]);
      });
    });

    describe('when the snapshot is empty', () => {
      it('throws an error naming the match', () => {
        const { handler } = connectTo('missing-match');
        const emitValue = firebaseMock.state.valueHandler!;

        expect(() => emitValue({ val: () => null })).toThrow(
          'Unable to connect to match with ID missing-match',
        );
        expect(handler).not.toHaveBeenCalled();
      });
    });

    describe('when the returned function is called', () => {
      it('unsubscribes from the match changes', () => {
        const { unsubscribe } = connectTo();

        unsubscribe();

        expect(firebaseMock.state.off).toEqual(['value']);
      });
    });
  });

  describe('findMatchByKey', () => {
    describe('when a match with the key is accepting players', () => {
      it('resolves its id', async () => {
        firebaseMock.state.snapshot = {
          match1: { status: MatchStatus.AWAITING },
          match2: { status: MatchStatus.PLAYERS_JOINING },
        };

        await expect(matchService.findMatchByKey('ABC123')).resolves.toBe('match2');
        expect(firebaseMock.state.queries).toEqual([
          { method: 'orderByChild', value: 'key' },
          { method: 'equalTo', value: 'ABC123' },
        ]);
      });
    });

    describe('when matches with the key exist but none is accepting players', () => {
      it('rejects with an error naming the key', async () => {
        firebaseMock.state.snapshot = {
          match1: { status: MatchStatus.PLAYING },
          match2: { status: MatchStatus.CLOSED },
        };

        await expect(matchService.findMatchByKey('ABC123')).rejects.toThrow(
          'Unable to connect to match with key ABC123',
        );
      });
    });

    describe('when no match with the key exists', () => {
      it('rejects with an error naming the key', async () => {
        firebaseMock.state.snapshot = null;

        await expect(matchService.findMatchByKey('ABC123')).rejects.toThrow(
          'Unable to connect to match with key ABC123',
        );
      });
    });
  });

  describe('createMatch', () => {
    describe('when no settings are given', () => {
      it('creates a match with the default settings and a generated key', async () => {
        const id = await matchService.createMatch({});
        const created = pushedAt(0);

        expect(id).toBe('generated-1');
        expect(created).toMatchObject({
          scoringMode: ScoringMode.STANDARD,
          bidSumRule: BidSumRule.FREE,
          zeroBidScores: false,
          createdBy: 'user-1',
          status: MatchStatus.PLAYERS_JOINING,
          players: [],
          hands: [],
        });
        expect(created.key).toMatch(/^[A-Z0-9]{6}$/);
        expect(created.key).not.toContain('O');
        expect(created.name).toBe(`Jogo ${String(created.key)}`);
        expect(created.createdAt).toBe(new Date(String(created.createdAt)).toISOString());
      });
    });

    describe('when a key, a name and settings are given', () => {
      it('uses the provided values', async () => {
        await matchService.createMatch({
          key: 'XYZ789',
          name: 'Copa da Família',
          scoringMode: ScoringMode.SIMPLIFIED,
          bidSumRule: BidSumRule.MUST_NOT_EQUAL,
          zeroBidScores: true,
        });

        expect(pushedAt(0)).toMatchObject({
          key: 'XYZ789',
          name: 'Copa da Família',
          scoringMode: ScoringMode.SIMPLIFIED,
          bidSumRule: BidSumRule.MUST_NOT_EQUAL,
          zeroBidScores: true,
        });
      });
    });
  });

  describe('addOfflinePlayer', () => {
    describe('when the player name is given', () => {
      it('creates a player with a generated avatar at the end of the order', async () => {
        const id = await matchService.addOfflinePlayer('match-1', 'Bia');
        const player = pushedAt(0);

        expect(id).toBe('generated-1');
        expect(player).toMatchObject({ name: 'Bia', order: 9999 });
        expect(player.avatar).toContain('seed=Bia');
        expect(player.addedAt).toBe(new Date(String(player.addedAt)).toISOString());
      });
    });
  });

  describe('addSignedUser', () => {
    describe('when a signed user is given', () => {
      it('creates a player linked to that user', async () => {
        await matchService.addSignedUser('match-1', {
          id: 'user-9',
          name: 'Bia',
          avatar: 'https://avatar.test/bia.svg',
        });

        expect(pushedAt(0)).toMatchObject({
          name: 'Bia',
          avatar: 'https://avatar.test/bia.svg',
          userId: 'user-9',
          order: 9999,
        });
      });
    });
  });

  describe('createHand', () => {
    describe('when the match has players', () => {
      it('creates the hand and a zeroed log for every player', async () => {
        firebaseMock.state.snapshot = {
          player1: { order: 1, addedAt: '2026-01-01T09:00:00.000Z' },
          player2: { order: 2, addedAt: '2026-01-01T09:01:00.000Z' },
        };

        const id = await matchService.createHand('match-1', {
          leadPlayer: 'player1',
          cardsPerHand: 3,
        });

        expect(id).toBe('generated-1');
        expect(firebaseMock.state.pushed[0]).toMatchObject({
          path: 'matches/match-1/hands',
          value: { leadPlayer: 'player1', cardsPerHand: 3, playerTurn: null },
        });
        expect(firebaseMock.state.pushed.slice(1)).toEqual([
          {
            path: 'matches/match-1/hands/generated-1/logs',
            value: { player: 'player1', bid: 0, tricksWon: 0 },
          },
          {
            path: 'matches/match-1/hands/generated-1/logs',
            value: { player: 'player2', bid: 0, tricksWon: 0 },
          },
        ]);
      });
    });
  });

  describe('updateMatch', () => {
    describe('when a Date is given for createdAt', () => {
      it('stores it as an ISO string', async () => {
        await matchService.updateMatch('match-1', {
          createdAt: new Date('2026-02-03T04:05:06.000Z'),
        });

        expect(firebaseMock.state.updated).toHaveLength(1);
        expect(firebaseMock.state.updated[0].path).toBe('matches/match-1');
        expect(firebaseMock.state.updated[0].value).toMatchObject({
          createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
        });
      });
    });
  });

  describe('updatePlayer', () => {
    describe('when a Date is given for addedAt', () => {
      it('stores it as an ISO string', async () => {
        await matchService.updatePlayer('match-1', 'player1', {
          addedAt: new Date('2026-02-03T04:05:06.000Z'),
        });

        expect(firebaseMock.state.updated).toHaveLength(1);
        expect(firebaseMock.state.updated[0].path).toBe('matches/match-1/players/player1');
        expect(firebaseMock.state.updated[0].value).toMatchObject({
          addedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
        });
      });
    });
  });

  describe('reorderPlayers', () => {
    describe('when a new player order is given', () => {
      it('stores the one-based position of each player', async () => {
        await matchService.reorderPlayers('match-1', ['player3', 'player1', 'player2']);

        const updates = firebaseMock.state.updated.reduce<Record<string, unknown>>(
          (byPath, { path, value }) => ({ ...byPath, [path]: value }),
          {},
        );

        expect(updates).toEqual({
          'matches/match-1/players/player3': { order: 1 },
          'matches/match-1/players/player1': { order: 2 },
          'matches/match-1/players/player2': { order: 3 },
        });
      });
    });
  });

  describe('removePlayer', () => {
    it('removes the player from the match', async () => {
      await matchService.removePlayer('match-1', 'player-1');

      expect(firebaseMock.state.removed).toEqual(['matches/match-1/players/player-1']);
    });
  });

  describe('updateHand', () => {
    describe('when a Date is given for createdAt', () => {
      it('stores it as an ISO string', async () => {
        await matchService.updateHand('match-1', 'hand-1', {
          createdAt: new Date('2026-02-03T04:05:06.000Z'),
        });

        expect(firebaseMock.state.updated).toHaveLength(1);
        expect(firebaseMock.state.updated[0].path).toBe('matches/match-1/hands/hand-1');
        expect(firebaseMock.state.updated[0].value).toMatchObject({
          createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
        });
      });
    });
  });

  describe('destroyHand', () => {
    it('removes the hand from the match', async () => {
      await matchService.destroyHand('match-1', 'hand-1');

      expect(firebaseMock.state.removed).toEqual(['matches/match-1/hands/hand-1']);
    });
  });

  describe('updateHandLog', () => {
    it('updates the log of the hand', async () => {
      await matchService.updateHandLog('match-1', 'hand-1', 'log-1', {
        bid: 2,
        tricksWon: 1,
      });

      expect(firebaseMock.state.updated).toEqual([
        {
          path: 'matches/match-1/hands/hand-1/logs/log-1',
          value: { bid: 2, tricksWon: 1 },
        },
      ]);
    });
  });
});
