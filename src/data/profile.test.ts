import type * as firestore from 'firebase/firestore';
import { type DocumentData } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { saveProfile } from './profile';

/**
 * Just enough of Firestore for `saveProfile`: a store of documents by path, a
 * query on `memberIds`, and the writes it makes.
 */
const store = new Map<string, DocumentData>();
const writes: Array<{ changes: DocumentData; path: string }> = [];
const NOW = { sentinel: 'serverTimestamp' };

vi.mock('./firebase', () => ({ db: {} }));

vi.mock('firebase/firestore', async (importOriginal) => {
  const original = await importOriginal<typeof firestore>();

  return {
    ...original,
    doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
    collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
    where: (_field: string, _op: string, value: unknown) => value,
    query: (ref: { path: string }, member: string) => ({ path: ref.path, member }),
    serverTimestamp: () => NOW,
    setDoc: (ref: { path: string }, data: DocumentData) => {
      store.set(ref.path, data);

      return Promise.resolve();
    },
    getDocs: ({ path, member }: { member: string; path: string }) =>
      Promise.resolve({
        docs: [...store.entries()]
          .filter(
            ([docPath, data]) =>
              docPath.startsWith(`${path}/`) && (data.memberIds as string[]).includes(member),
          )
          .map(([docPath, data]) => ({ ref: { path: docPath }, data: () => data })),
      }),
    updateDoc: (ref: { path: string }, changes: DocumentData) => {
      if (store.get(ref.path)?.locked) {
        return Promise.reject(new Error('permission-denied'));
      }

      writes.push({ path: ref.path, changes });

      return Promise.resolve();
    },
  };
});

const AVATAR = 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc';

function match(
  status: string,
  player: DocumentData | null,
  extra: DocumentData = {},
): DocumentData {
  return {
    status,
    memberIds: ['u1'],
    players: player ? { u1: player } : {},
    ...extra,
  };
}

const anaPlayer = { kind: 'user', name: 'Ana', userId: 'u1', photoURL: null };

describe('saveProfile', () => {
  beforeEach(() => {
    store.clear();
    writes.length = 0;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('stores the trimmed name and the photo with the server time', async () => {
    await saveProfile('u1', { name: '  Aninha ', photoURL: AVATAR });

    expect(store.get('users/u1')).toEqual({ name: 'Aninha', photoURL: AVATAR, updatedAt: NOW });
  });

  it('drops a photo from a host the rules refuse', async () => {
    await saveProfile('u1', { name: 'Ana', photoURL: 'https://tracker.example/a.png' });

    expect(store.get('users/u1')?.photoURL).toBeNull();
  });

  it('updates the user’s own record in the open matches they play in', async () => {
    store.set('matches/m1', match('bidding', anaPlayer));

    await saveProfile('u1', { name: 'Aninha', photoURL: AVATAR });

    expect(writes).toEqual([
      {
        path: 'matches/m1',
        changes: { 'players.u1.name': 'Aninha', 'players.u1.photoURL': AVATAR },
      },
    ]);
  });

  describe('with matches that must keep their records', () => {
    it('leaves closed matches, matches they only own, and unchanged records alone', async () => {
      store.set('matches/closed', match('closed', anaPlayer));
      store.set('matches/owned', match('awaiting', null));
      store.set('matches/same', match('awaiting', { ...anaPlayer, photoURL: AVATAR }));

      await saveProfile('u1', { name: 'Ana', photoURL: AVATAR });

      expect(writes).toEqual([]);
    });
  });

  describe('when one match refuses the write', () => {
    it('still updates the others', async () => {
      store.set('matches/m1', match('bidding', anaPlayer, { locked: true }));
      store.set('matches/m2', match('awaiting', anaPlayer));

      await saveProfile('u1', { name: 'Aninha', photoURL: null });

      expect(writes.map((write) => write.path)).toEqual(['matches/m2']);
    });
  });
});
