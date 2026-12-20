import type * as firestore from 'firebase/firestore';
import { type DocumentData } from 'firebase/firestore';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileNotInMatchesError, saveProfile, subscribeProfile } from './profile';

/**
 * Just enough of Firestore for `saveProfile`: a store of documents by path, a
 * query on `memberIds`, and the writes it makes to matches.
 */
const store = new Map<string, DocumentData>();
const writes: Array<{ changes: DocumentData; path: string }> = [];
const NOW = { sentinel: 'serverTimestamp' };
let failListing = false;
let beforeListing: () => void = () => undefined;

type SnapshotListener = (snapshot: {
  data: () => DocumentData | undefined;
  metadata: { fromCache: boolean };
}) => void;

let snapshotListener: SnapshotListener = () => undefined;
let errorListener: (error: Error) => void = () => undefined;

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
    onSnapshot: (
      _ref: unknown,
      _options: unknown,
      listener: SnapshotListener,
      onError: (error: Error) => void,
    ) => {
      snapshotListener = listener;
      errorListener = onError;

      return () => undefined;
    },
    getDocsFromServer: ({ path, member }: { member: string; path: string }) =>
      (beforeListing(), failListing)
        ? Promise.reject(new Error('unavailable'))
        : Promise.resolve({
            docs: [...store.entries()]
              .filter(
                ([docPath, data]) =>
                  docPath.startsWith(`${path}/`) && (data.memberIds as string[]).includes(member),
              )
              .map(([docPath, data]) => ({ ref: { path: docPath }, data: () => data })),
          }),
    runTransaction: async (
      _db: unknown,
      run: (transaction: unknown) => Promise<unknown>,
    ): Promise<unknown> =>
      run({
        get: (ref: { path: string }) => Promise.resolve({ data: () => store.get(ref.path) }),
        update: (ref: { path: string }, changes: DocumentData) => {
          if (store.get(ref.path)?.locked) {
            throw new Error('permission-denied');
          }

          writes.push({ path: ref.path, changes });
        },
        set: (ref: { path: string }, data: DocumentData) => {
          store.set(ref.path, data);
        },
      }),
  };
});

const AVATAR = 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc';
const ACCOUNT = { name: 'Ana', photoURL: null };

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
    failListing = false;
    beforeListing = () => undefined;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('stores the trimmed name and the photo with the server time', async () => {
    await saveProfile('u1', { name: '  Aninha ', photoURL: AVATAR }, ACCOUNT);

    expect(store.get('users/u1')).toEqual({ name: 'Aninha', photoURL: AVATAR, updatedAt: NOW });
  });

  describe('with only the name changed', () => {
    it('keeps the photo stored on the server', async () => {
      store.set('users/u1', { name: 'Ana', photoURL: AVATAR });

      await saveProfile('u1', { name: 'Aninha' }, ACCOUNT);

      expect(store.get('users/u1')).toEqual({ name: 'Aninha', photoURL: AVATAR, updatedAt: NOW });
    });

    it('takes the photo from the fallback while no profile is stored', async () => {
      await saveProfile('u1', { name: 'Aninha' }, { name: 'Ana', photoURL: AVATAR });

      expect(store.get('users/u1')?.photoURL).toBe(AVATAR);
    });
  });

  it('drops a photo from a host the rules refuse', async () => {
    await saveProfile('u1', { name: 'Ana', photoURL: 'https://tracker.example/a.png' }, ACCOUNT);

    expect(store.get('users/u1')?.photoURL).toBeNull();
  });

  it('updates the user’s own record in the open matches they play in', async () => {
    store.set('matches/m1', match('bidding', anaPlayer));

    await saveProfile('u1', { name: 'Aninha', photoURL: AVATAR }, ACCOUNT);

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

      await saveProfile('u1', { name: 'Ana', photoURL: AVATAR }, ACCOUNT);

      expect(writes).toEqual([]);
    });
  });

  describe('when one match refuses the write', () => {
    it('still updates the others, then says how many failed', async () => {
      store.set('matches/m1', match('bidding', anaPlayer, { locked: true }));
      store.set('matches/m2', match('awaiting', anaPlayer));

      const saving = saveProfile('u1', { name: 'Aninha', photoURL: null }, ACCOUNT);

      await expect(saving).rejects.toThrow(ProfileNotInMatchesError);
      await expect(saving).rejects.toMatchObject({ failedMatches: 1 });
      expect(writes.map((write) => write.path)).toEqual(['matches/m2']);
    });
  });

  describe('when the matches cannot be listed', () => {
    it('keeps the saved profile and says the matches were not updated', async () => {
      failListing = true;

      const saving = saveProfile('u1', { name: 'Aninha', photoURL: null }, ACCOUNT);

      await expect(saving).rejects.toMatchObject({ failedMatches: null });
      expect(store.get('users/u1')?.name).toBe('Aninha');
    });
  });

  describe('when a newer save overtook it', () => {
    it('leaves the matches to the newer profile', async () => {
      store.set('matches/m1', match('bidding', anaPlayer));

      // The newer save lands after this one stored its profile.
      beforeListing = () => store.set('users/u1', { name: 'Ana Maria', photoURL: null });

      await saveProfile('u1', { name: 'Aninha', photoURL: null }, ACCOUNT);

      expect(writes).toEqual([]);
    });
  });
});

describe('subscribeProfile', () => {
  const cached = { data: () => ({ name: 'Old', photoURL: null }), metadata: { fromCache: true } };
  const fresh = { data: () => ({ name: 'New', photoURL: null }), metadata: { fromCache: false } };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('when online', () => {
    it('holds a cached profile back until the server answers', () => {
      const onNext = vi.fn();

      subscribeProfile('u1', onNext, vi.fn());
      snapshotListener(cached);

      expect(onNext).not.toHaveBeenCalled();

      snapshotListener(fresh);

      expect(onNext).toHaveBeenCalledTimes(1);
      expect(onNext).toHaveBeenCalledWith({ name: 'New', photoURL: null });
    });

    it('uses the cached profile if the server does not answer in time', () => {
      const onNext = vi.fn();

      subscribeProfile('u1', onNext, vi.fn());
      snapshotListener(cached);
      vi.advanceTimersByTime(5000);

      expect(onNext).toHaveBeenCalledWith({ name: 'Old', photoURL: null });
    });

    it('replaces the cached profile when the server answers late', () => {
      const onNext = vi.fn();

      subscribeProfile('u1', onNext, vi.fn());
      snapshotListener(cached);
      vi.advanceTimersByTime(5000);
      snapshotListener(fresh);

      expect(onNext).toHaveBeenCalledTimes(2);
      expect(onNext).toHaveBeenLastCalledWith({ name: 'New', photoURL: null });
    });
  });

  describe('when the listener fails with a cached profile waiting', () => {
    it('reports the error and never delivers the cached profile', () => {
      const onNext = vi.fn();
      const onError = vi.fn();
      const error = new Error('permission-denied');

      subscribeProfile('u1', onNext, onError);
      snapshotListener(cached);
      errorListener(error);
      vi.advanceTimersByTime(5000);

      expect(onError).toHaveBeenCalledWith(error);
      expect(onNext).not.toHaveBeenCalled();
    });
  });

  describe('when the connection drops with a cached profile waiting', () => {
    it('shows the newer cached profile and never the older one', () => {
      const onNext = vi.fn();
      const newer = {
        data: () => ({ name: 'Newer', photoURL: null }),
        metadata: { fromCache: true },
      };

      subscribeProfile('u1', onNext, vi.fn());
      snapshotListener(cached);
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      snapshotListener(newer);
      vi.advanceTimersByTime(5000);

      expect(onNext).toHaveBeenCalledTimes(1);
      expect(onNext).toHaveBeenCalledWith({ name: 'Newer', photoURL: null });
    });
  });

  describe('when offline', () => {
    it('uses the cached profile right away', () => {
      const onNext = vi.fn();

      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      subscribeProfile('u1', onNext, vi.fn());
      snapshotListener(cached);

      expect(onNext).toHaveBeenCalledWith({ name: 'Old', photoURL: null });
    });
  });
});
