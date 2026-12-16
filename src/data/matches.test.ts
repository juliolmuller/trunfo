import type * as firestore from 'firebase/firestore';
import { type DocumentData } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildMatch, buildPlayer } from '~/test/factories';

import { MatchFullError, rejoinPlayer, removePlayer } from './matches';

/**
 * A small in-memory Firestore: enough of `runTransaction`, `doc` and the field
 * sentinels for the player operations, which read the match again in a
 * transaction before they write.
 */
const store = new Map<string, DocumentData>();

const DELETE = { sentinel: 'delete' };

vi.mock('./firebase', () => ({ db: {} }));

vi.mock('firebase/firestore', async (importOriginal) => {
  const original = await importOriginal<typeof firestore>();

  return {
    ...original,
    doc: (_db: unknown, ...path: string[]) => ({ id: path.at(-1), path: path.join('/') }),
    collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
    deleteField: () => DELETE,
    increment: (by: number) => ({ sentinel: 'increment', by }),
    arrayRemove: (...values: unknown[]) => ({ sentinel: 'arrayRemove', values }),
    runTransaction: async (
      _db: unknown,
      run: (transaction: unknown) => Promise<unknown>,
    ): Promise<unknown> => {
      const writes: Array<[string, DocumentData]> = [];
      const result = await run({
        get: (ref: { id: string; path: string }) =>
          Promise.resolve({ id: ref.id, data: () => structuredClone(store.get(ref.path)) }),
        update: (ref: { path: string }, changes: DocumentData) => writes.push([ref.path, changes]),
      });

      for (const [path, changes] of writes) {
        store.set(path, applyChanges(store.get(path) ?? {}, changes));
      }

      return result;
    },
  };
});

/**
 * Applies an update with dotted field paths and the sentinels above.
 */
function applyChanges(data: DocumentData, changes: DocumentData): DocumentData {
  const next = structuredClone(data);

  for (const [path, value] of Object.entries(changes)) {
    const keys = path.split('.');
    const last = keys.pop() ?? '';
    let target = next;

    for (const key of keys) {
      target = target[key] as DocumentData;
    }

    if (value === DELETE) {
      delete target[last];
    } else if (value?.sentinel === 'increment') {
      target[last] = Number(target[last] ?? 0) + Number(value.by);
    } else if (value?.sentinel === 'arrayRemove') {
      target[last] = (target[last] as unknown[]).filter((item) => !value.values.includes(item));
    } else {
      target[last] = value;
    }
  }

  return next;
}

function playerDoc(seat: number, active = true): DocumentData {
  return {
    kind: 'guest',
    name: `Player ${seat}`,
    userId: null,
    photoURL: null,
    seat,
    startingScore: 0,
    joinedAt: null,
    active,
  };
}

function storedMatch(): DocumentData {
  return store.get('matches/match-1') ?? {};
}

describe('player operations', () => {
  beforeEach(() => {
    store.clear();
    store.set('matches/match-1', {
      owner: 'owner-uid',
      players: { p1: playerDoc(1), p2: playerDoc(2), p3: playerDoc(3, false) },
      memberIds: ['owner-uid'],
      activePlayerCount: 2,
      lastSeat: 3,
    });
  });

  describe('removePlayer', () => {
    const match = buildMatch();
    const player = buildPlayer({ id: 'p1', seat: 1 });

    it('counts a player who leaves the table once', async () => {
      await removePlayer(match, player, true);

      expect(storedMatch().players.p1.active).toBe(false);
      expect(storedMatch().activePlayerCount).toBe(1);
    });

    it('counts the same player once when two removals use the same old snapshot', async () => {
      await removePlayer(match, player, true);
      await removePlayer(match, player, true);

      expect(storedMatch().activePlayerCount).toBe(1);
    });

    it('counts a deleted player once when two removals use the same old snapshot', async () => {
      await removePlayer(match, player, false);
      await removePlayer(match, player, false);

      expect(storedMatch().players.p1).toBeUndefined();
      expect(storedMatch().activePlayerCount).toBe(1);
    });

    it('does not count a player who had already left', async () => {
      await removePlayer(match, buildPlayer({ id: 'p3', seat: 3 }), false);

      expect(storedMatch().players.p3).toBeUndefined();
      expect(storedMatch().activePlayerCount).toBe(2);
    });
  });

  describe('rejoinPlayer', () => {
    it('brings back a player who left and counts them', async () => {
      await rejoinPlayer('match-1', 'p3');

      expect(storedMatch().players.p3.active).toBe(true);
      expect(storedMatch().activePlayerCount).toBe(3);
    });

    it('counts a player brought back twice only once', async () => {
      await rejoinPlayer('match-1', 'p3');
      await rejoinPlayer('match-1', 'p3');

      expect(storedMatch().activePlayerCount).toBe(3);
    });

    it('refuses to bring back a player to a table of 20', async () => {
      const players: Record<string, DocumentData> = { p3: playerDoc(3, false) };

      for (let seat = 4; seat < 24; seat += 1) {
        players[`p${seat}`] = playerDoc(seat);
      }

      store.set('matches/match-1', { ...storedMatch(), players, activePlayerCount: 20 });

      await expect(rejoinPlayer('match-1', 'p3')).rejects.toThrow(MatchFullError);
      expect(storedMatch().players.p3.active).toBe(false);
    });
  });
});
