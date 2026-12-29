import { FirebaseError } from 'firebase/app';
import type * as firestore from 'firebase/firestore';
import { type DocumentData } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isMatchCode } from '~/domain/matchCode';
import { defaultSettings } from '~/domain/settings';
import { type Match, type MatchPlayer, MatchStatus, type OwnershipOffer } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';

import { matchFromDoc } from './converters';
import {
  acceptOwnershipOffer,
  addGuest,
  assignMatchCode,
  cancelHand,
  cancelOwnershipOffer,
  closeHand,
  correctEntries,
  createMatch,
  declineOwnershipOffer,
  deleteMatch,
  entryEdits,
  findMatchByCode,
  givePlayerTurn,
  HandInProgressError,
  InvalidRecordError,
  joinMatch,
  MatchFullError,
  moveSeat,
  NotGuestError,
  NotLateJoinerError,
  OfferGoneError,
  offerOwnership,
  placeBid,
  PlayersNotJoiningError,
  PublicMatchCodeError,
  rejoinPlayer,
  removePlayer,
  renamePlayer,
  reopenMatch,
  reportTricks,
  saveSeats,
  SeatMoveInProgressError,
  setGuestAvatar,
  setStartingScore,
  setStatus,
  SettingsLockedError,
  setTrumpColor,
  StaleHandError,
  StalePlayerError,
  startHand,
  startMatch,
  startPlaying,
  startScoring,
  updateMatchDetails,
  WrongMatchCodeError,
} from './matches';

/**
 * A small in-memory Firestore: enough of `runTransaction`, `doc`, `getDocs` and
 * the field sentinels for the operations, which read the match and hand again
 * in a transaction before they write.
 */
const store = new Map<string, DocumentData>();

const NO_OFFER = { offerId: null, offeredAt: null, offeredTo: null, offeredToName: null };
const OFFERED_AT = new Date('2026-12-18T12:00:00Z');

function offer(
  offerId: string,
  offeredTo: string,
  offeredToName: string,
  offeredAt = OFFERED_AT,
): DocumentData {
  return { offerId, offeredAt, offeredTo, offeredToName };
}

/**
 * The offer as a screen saw it.
 */
function seen(id: string, userId = 'u2', madeAt: Date | null = OFFERED_AT): OwnershipOffer {
  return { id, madeAt, userId, name: 'Bia' };
}

const DENIED = new FirebaseError('permission-denied', 'Refused by the rules.');
const OFFLINE = new FirebaseError('unavailable', 'Offline.');

const DELETE = { sentinel: 'delete' };
const NOW = { sentinel: 'serverTimestamp' };

let nextId = 0;

/**
 * Errors the next transactions fail with, one each, before writing anything.
 */
const failures: Error[] = [];

vi.mock('./firebase', () => ({ auth: { currentUser: { uid: 'owner-uid' } }, db: {} }));

vi.mock('firebase/firestore', async (importOriginal) => {
  const original = await importOriginal<typeof firestore>();

  return {
    ...original,
    doc: (_dbOrRef: unknown, ...path: string[]) => {
      const parent = (_dbOrRef as { path?: string }).path;
      const full = path.length > 0 ? path.join('/') : `${parent}/new-${(nextId += 1)}`;

      return { id: full.split('/').at(-1), path: full };
    },
    collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
    query: (ref: { path: string }, ...constraints: unknown[]) => ({ path: ref.path, constraints }),
    where: (field: string, _op: string, value: unknown) => ({ field, value }),
    limit: () => null,
    getDocs: (queried: {
      constraints: Array<{ field: string; value: unknown } | null>;
      path: string;
    }) => {
      const docs = [...store.entries()].filter(([path, data]) => {
        const inCollection =
          path.startsWith(`${queried.path}/`) && !path.slice(queried.path.length + 1).includes('/');

        return (
          inCollection
          && queried.constraints.every(
            (constraint) =>
              !constraint || (data[constraint.field] as unknown[]).includes(constraint.value),
          )
        );
      });

      return Promise.resolve({ empty: docs.length === 0, docs });
    },
    getDocFromServer: (ref: { path: string }) => {
      const failure = failures.shift();

      return failure
        ? Promise.reject(failure)
        : Promise.resolve({ exists: () => store.has(ref.path), data: () => store.get(ref.path) });
    },
    getDocsFromServer: (ref: { path: string }) => {
      const failure = failures.shift();
      const docs = [...store.keys()]
        .filter((path) => path.startsWith(`${ref.path}/`))
        .map((path) => ({ ref: { path } }));

      return failure ? Promise.reject(failure) : Promise.resolve({ docs });
    },
    deleteField: () => DELETE,
    serverTimestamp: () => NOW,
    increment: (by: number) => ({ sentinel: 'increment', by }),
    arrayRemove: (...values: unknown[]) => ({ sentinel: 'arrayRemove', values }),
    arrayUnion: (...values: unknown[]) => ({ sentinel: 'arrayUnion', values }),
    runTransaction: async (
      _db: unknown,
      run: (transaction: unknown) => Promise<unknown>,
    ): Promise<unknown> => {
      const writes: Array<[string, DocumentData | null, 'delete' | 'set' | 'update']> = [];
      const failure = failures.shift();

      if (failure) {
        throw failure;
      }

      const result = await run({
        get: (ref: { id: string; path: string }) =>
          Promise.resolve({
            id: ref.id,
            ref,
            exists: () => store.has(ref.path),
            data: () => structuredClone(store.get(ref.path)),
          }),
        set: (ref: { path: string }, data: DocumentData) => writes.push([ref.path, data, 'set']),
        update: (ref: { path: string }, changes: DocumentData) =>
          writes.push([ref.path, changes, 'update']),
        delete: (ref: { path: string }) => writes.push([ref.path, null, 'delete']),
      });

      for (const [path, changes, kind] of writes) {
        if (kind === 'delete') {
          store.delete(path);
        } else if (kind === 'set') {
          store.set(path, structuredClone(changes ?? {}));
        } else {
          store.set(path, applyChanges(store.get(path) ?? {}, changes ?? {}));
        }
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
    } else if (value?.sentinel === 'arrayUnion') {
      const items = (target[last] ?? []) as unknown[];

      target[last] = [...items, ...value.values.filter((item: unknown) => !items.includes(item))];
    } else {
      target[last] = value;
    }
  }

  return next;
}

/**
 * When the stored players joined, the same as `buildPlayer`'s default.
 */
const JOINED = new Date('2026-12-15T20:00:00Z');

function playerDoc(seat: number): DocumentData {
  return {
    kind: 'guest',
    name: `Player ${seat}`,
    userId: null,
    photoURL: null,
    seat,
    startingScore: 0,
    joinedAt: JOINED,
  };
}

function handDoc(overrides: DocumentData = {}): DocumentData {
  return {
    index: 0,
    cardsPerHand: 3,
    leadPlayer: 'p1',
    playerTurn: 'p1',
    players: ['p1', 'p2'],
    entries: { p1: { bid: null, tricksWon: null }, p2: { bid: null, tricksWon: null } },
    bidSum: 0,
    createdAt: null,
    closedAt: null,
    ...overrides,
  };
}

function storedHand(): DocumentData {
  return store.get('matches/match-1/hands/h0') ?? {};
}

function storedMatch(): DocumentData {
  return store.get('matches/match-1') ?? {};
}

/**
 * Fills the table of `match-1` with 20 players, `p4` to `p23`, and keeps `p3`,
 * who left.
 */
function seatTwenty(): void {
  const players: Record<string, DocumentData> = { p3: playerDoc(3) };
  const activePlayerIds: string[] = [];

  for (let seat = 4; seat < 24; seat += 1) {
    players[`p${seat}`] = playerDoc(seat);
    activePlayerIds.push(`p${seat}`);
  }

  store.set('matches/match-1', { ...storedMatch(), players, activePlayerIds, lastSeat: 23 });
}

describe('player operations', () => {
  beforeEach(() => {
    store.clear();
    store.set('matches/match-1', {
      owner: 'owner-uid',
      players: { p1: playerDoc(1), p2: playerDoc(2), p3: playerDoc(3) },
      memberIds: ['owner-uid'],
      activePlayerIds: ['p1', 'p2'],
      lastSeat: 3,
    });
  });

  describe('removePlayer', () => {
    const match = buildMatch();
    const player = buildPlayer({ id: 'p1', seat: 1 });

    describe('when a hand was closed', () => {
      beforeEach(() => {
        store.set('matches/match-1', { ...storedMatch(), handsPlayed: 1 });
      });

      it('keeps the record, marked as having left, and counts them once', async () => {
        await removePlayer(match, player);

        expect(storedMatch().players.p1).toBeDefined();
        expect(storedMatch().activePlayerIds).not.toContain('p1');
        expect(storedMatch().activePlayerIds).toHaveLength(1);
      });

      it('counts the same player once when two removals use the same old snapshot', async () => {
        await removePlayer(match, player);
        await removePlayer(match, player);

        expect(storedMatch().activePlayerIds).toHaveLength(1);
      });
    });

    describe('when no hand was closed', () => {
      it('deletes the record and counts them once, however many removals', async () => {
        await removePlayer(match, player);
        await removePlayer(match, player);

        expect(storedMatch().players.p1).toBeUndefined();
        expect(storedMatch().activePlayerIds).toHaveLength(1);
      });

      it('leaves alone a player who was removed and joined again meanwhile', async () => {
        await removePlayer(match, buildPlayer({ id: 'p1', seat: 1, joinedAt: new Date(0) }));

        expect(storedMatch().players.p1).toBeDefined();
        expect(storedMatch().activePlayerIds).toContain('p1');
      });

      it('does not count a player who had already left', async () => {
        await removePlayer(match, buildPlayer({ id: 'p3', seat: 3 }));

        expect(storedMatch().players.p3).toBeUndefined();
        expect(storedMatch().activePlayerIds).toHaveLength(2);
      });

      it('refuses while a hand is in progress', async () => {
        store.set('matches/match-1', { ...storedMatch(), currentHandId: 'h9' });

        await expect(removePlayer(match, player)).rejects.toThrow(HandInProgressError);
        expect(storedMatch().players.p1).toBeDefined();
        expect(storedMatch().activePlayerIds).toContain('p1');
      });

      it('keeps the record when a hand was closed after the hands were read', async () => {
        store.set('matches/match-1', { ...storedMatch(), handsPlayed: 1, currentHandId: null });

        await removePlayer(match, player);

        expect(storedMatch().players.p1).toBeDefined();
        expect(storedMatch().activePlayerIds).not.toContain('p1');
      });
    });
  });

  describe('createMatch', () => {
    const owner = { id: 'u9', name: 'Ana', photoURL: null, accountPhotoURL: null };
    const newMatch = { name: 'Sexta', settings: defaultSettings(), ownerPlays: true };

    it('seats an owner who plays with the profile stored when it is created', async () => {
      store.set('users/u9', {
        name: 'Aninha',
        photoURL: 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc',
      });

      const id = await createMatch(owner, newMatch);

      expect(store.get(`matches/${id}`)?.players.u9).toMatchObject({
        name: 'Aninha',
        photoURL: 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc',
      });
    });

    it('seats them with the user’s details while no profile is stored', async () => {
      const id = await createMatch(owner, newMatch);

      expect(store.get(`matches/${id}`)?.players.u9).toMatchObject({ name: 'Ana', photoURL: null });
    });

    it('gives the match a code that leads back to it', async () => {
      const id = await createMatch(owner, newMatch);
      const code = store.get(`matches/${id}/private/code`)?.code;

      expect(isMatchCode(code)).toBe(true);
      expect(store.get(`matchCodes/${code}`)).toEqual({ matchId: id });
    });

    it('keeps the code out of the match, which anyone can read', async () => {
      const id = await createMatch(owner, newMatch);

      expect(store.get(`matches/${id}`)).not.toHaveProperty('code');
    });

    it('tries another code when the first is refused', async () => {
      failures.push(DENIED);

      const id = await createMatch(owner, newMatch);

      expect(store.has(`matches/${id}`)).toBe(true);
    });

    it('gives up when every code is refused', async () => {
      failures.push(DENIED, DENIED, DENIED);

      await expect(createMatch(owner, newMatch)).rejects.toBe(DENIED);
    });

    it('does not try again after another failure', async () => {
      failures.push(OFFLINE);

      await expect(createMatch(owner, newMatch)).rejects.toBe(OFFLINE);
    });
  });

  describe('assignMatchCode', () => {
    const storedCode = (): unknown => store.get('matches/match-1/private/code')?.code;

    it('gives a code to a match without one', async () => {
      await assignMatchCode('match-1');

      expect(store.get(`matchCodes/${storedCode()}`)).toEqual({ matchId: 'match-1' });
      expect(storedMatch()).not.toHaveProperty('code');
    });

    it('keeps the code a match already has', async () => {
      store.set('matches/match-1/private/code', { code: 'K7M2QX' });

      await assignMatchCode('match-1');

      expect(storedCode()).toBe('K7M2QX');
    });

    describe('when the match still has its code in its public data', () => {
      beforeEach(async () => {
        store.set('matches/match-1', { ...storedMatch(), code: 'K7M2QX' });
        store.set('matchCodes/K7M2QX', { matchId: 'match-1' });

        await assignMatchCode('match-1');
      });

      it('gives the match a new, private code', () => {
        expect(isMatchCode(String(storedCode()))).toBe(true);
        expect(storedCode()).not.toBe('K7M2QX');
        expect(store.get(`matchCodes/${storedCode()}`)).toEqual({ matchId: 'match-1' });
        expect(storedMatch()).not.toHaveProperty('code');
      });

      it('leaves the old code opening nothing', async () => {
        const user = { id: 'u9', name: 'Ana', photoURL: null, accountPhotoURL: null };
        const match = matchFromDoc('match-1', storedMatch());

        expect(await findMatchByCode('K7M2QX')).toEqual({ status: 'notFound' });
        await expect(joinMatch(match, user, 'K7M2QX')).rejects.toThrow(WrongMatchCodeError);
      });
    });
  });

  describe('findMatchByCode', () => {
    it('finds the match the code opens', async () => {
      store.set('matchCodes/K7M2QX', { matchId: 'match-1' });

      expect(await findMatchByCode('K7M2QX')).toEqual({ status: 'found', matchId: 'match-1' });
    });

    it('says when no match has the code', async () => {
      expect(await findMatchByCode('K7M2QX')).toEqual({ status: 'notFound' });
    });

    it('says the match is not accepting players when the read is refused', async () => {
      failures.push(DENIED);

      expect(await findMatchByCode('K7M2QX')).toEqual({ status: 'notJoining' });
    });

    it('passes on any other failure', async () => {
      failures.push(OFFLINE);

      await expect(findMatchByCode('K7M2QX')).rejects.toBe(OFFLINE);
    });
  });

  describe('joinMatch', () => {
    const user = { id: 'u9', name: 'Ana', photoURL: null, accountPhotoURL: null };
    const CODE = 'K7M2QX';

    /**
     * The match as the user sees it when they press the button.
     */
    const seenMatch = (): Match => matchFromDoc('match-1', storedMatch());

    beforeEach(() => {
      store.set(`matchCodes/${CODE}`, { matchId: 'match-1' });
    });

    it('sends the code along, for the security rules to check', async () => {
      await joinMatch(seenMatch(), user, CODE);

      expect(store.get('matches/match-1/joins/u9')).toEqual({ code: CODE, joinedAt: NOW });
    });

    it.each([
      ['no code', null],
      ['a code no match has', 'ABCDEF'],
      ['the code of another match', 'XYZ234'],
    ])('refuses %s', async (_, code) => {
      store.set('matchCodes/XYZ234', { matchId: 'match-2' });

      await expect(joinMatch(seenMatch(), user, code)).rejects.toThrow(WrongMatchCodeError);
      expect(storedMatch().players.u9).toBeUndefined();
    });

    it('says when the code of an older match is still public, which lets no one in', async () => {
      store.set('matches/match-1', { ...storedMatch(), code: CODE });

      await expect(joinMatch(seenMatch(), user, CODE)).rejects.toThrow(PublicMatchCodeError);
      expect(storedMatch().players.u9).toBeUndefined();
    });

    it('seats the user after the last seat and counts them', async () => {
      await joinMatch(seenMatch(), user, CODE);

      expect(storedMatch().players.u9.seat).toBe(4);
      expect(storedMatch().lastSeat).toBe(4);
      expect(storedMatch().activePlayerIds).toHaveLength(3);
      expect(storedMatch().memberIds).toContain('u9');
    });

    it('shows the profile stored when they join, even one saved after the user was read', async () => {
      store.set('users/u9', {
        name: 'Aninha',
        photoURL: 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc',
      });

      await joinMatch(seenMatch(), user, CODE);

      expect(storedMatch().players.u9.name).toBe('Aninha');
      expect(storedMatch().players.u9.photoURL).toBe(
        'https://api.dicebear.com/10.x/thumbs/svg?seed=abc',
      );
    });

    it('changes nothing when the user already joined', async () => {
      await joinMatch(seenMatch(), user, CODE);
      await joinMatch(seenMatch(), user, CODE);

      expect(storedMatch().players.u9.seat).toBe(4);
      expect(storedMatch().activePlayerIds).toHaveLength(3);
    });

    describe('when the user was removed but kept their record', () => {
      beforeEach(() => {
        store.set('matches/match-1', {
          ...storedMatch(),
          status: 'players joining',
          players: {
            ...storedMatch().players,
            u9: { ...playerDoc(3), kind: 'user', userId: 'u9', name: 'Ana', startingScore: -5 },
          },
          memberIds: ['owner-uid', 'u9'],
        });
      });

      it('brings them back to the table with the record they kept', async () => {
        await joinMatch(seenMatch(), user, CODE);

        expect(storedMatch().activePlayerIds).toContain('u9');
        expect(storedMatch().players.u9.seat).toBe(3);
        expect(storedMatch().players.u9.startingScore).toBe(-5);
        expect(storedMatch().lastSeat).toBe(3);
      });

      it('does not ask them for the code again', async () => {
        await joinMatch(seenMatch(), user, null);

        expect(storedMatch().activePlayerIds).toContain('u9');
      });

      it('refuses once the match is under way', async () => {
        store.set('matches/match-1', { ...storedMatch(), status: 'awaiting' });

        await expect(joinMatch(seenMatch(), user, CODE)).rejects.toThrow(PlayersNotJoiningError);
        expect(storedMatch().activePlayerIds).not.toContain('u9');
      });

      it('refuses when the table is full', async () => {
        const { players } = storedMatch();

        seatTwenty();
        store.set('matches/match-1', {
          ...storedMatch(),
          players: { ...storedMatch().players, u9: players.u9 },
        });

        await expect(joinMatch(seenMatch(), user, CODE)).rejects.toThrow(MatchFullError);
        expect(storedMatch().activePlayerIds).not.toContain('u9');
      });
    });

    it('cuts a long account name to the longest name the rules accept', async () => {
      await joinMatch(seenMatch(), { ...user, name: 'A'.repeat(50) }, CODE);

      expect(storedMatch().players.u9.name).toBe('A'.repeat(40));
    });

    it('leaves out a profile photo that is not from Google', async () => {
      await joinMatch(
        seenMatch(),
        { ...user, photoURL: 'https://tracker.example/pixel.png' },
        CODE,
      );

      expect(storedMatch().players.u9.photoURL).toBeNull();
    });

    it('refuses a 21st player', async () => {
      seatTwenty();

      await expect(joinMatch(seenMatch(), user, CODE)).rejects.toThrow(MatchFullError);
      expect(storedMatch().players.u9).toBeUndefined();
    });
  });

  describe('addGuest', () => {
    it('seats each guest in a new seat', async () => {
      await addGuest(buildMatch({ id: 'match-1' }), ' Bia ');
      await addGuest(buildMatch({ id: 'match-1' }), 'Caio');

      const seats = Object.values(storedMatch().players as Record<string, DocumentData>)
        .map((stored) => stored.seat as number)
        .sort((first, second) => first - second);

      expect(seats).toEqual([1, 2, 3, 4, 5]);
      expect(storedMatch().activePlayerIds).toHaveLength(4);
    });

    function newGuest(): DocumentData {
      const players = storedMatch().players as Record<string, DocumentData>;

      return Object.values(players).find((stored) => stored.name === 'Bia') ?? {};
    }

    it('adds a guest at 0, not as a late joiner, while the first hand is still open', async () => {
      store.set('matches/match-1', { ...storedMatch(), currentHandId: 'h0', handsPlayed: 0 });

      await addGuest(buildMatch({ id: 'match-1' }), 'Bia');

      expect(newGuest()).toMatchObject({ startingScore: 0, lateJoiner: false });
    });

    it('adds a guest at 0, as a late joiner, once a hand was closed', async () => {
      store.set('matches/match-1', { ...storedMatch(), handsPlayed: 1 });

      await addGuest(buildMatch({ id: 'match-1' }), 'Bia');

      expect(newGuest()).toMatchObject({ startingScore: 0, lateJoiner: true });
    });
  });

  describe('offerOwnership', () => {
    it('offers the match to the user, by name, with a new offer id', async () => {
      await offerOwnership('match-1', { userId: 'u2', name: '  Bia  ' });

      expect(storedMatch()).toMatchObject({
        offeredTo: 'u2',
        offeredToName: 'Bia',
        offeredAt: NOW,
      });
      expect(storedMatch().offerId).toEqual(expect.any(String));
    });

    it('replaces an earlier offer, with another id', async () => {
      store.set('matches/match-1', { ...storedMatch(), ...offer('o1', 'u2', 'Bia') });

      await offerOwnership('match-1', { userId: 'u3', name: 'Caio' });

      expect(storedMatch()).toMatchObject({ offeredTo: 'u3', offeredToName: 'Caio' });
      expect(storedMatch().offerId).not.toBe('o1');
    });

    it('refuses to offer the match to its owner', async () => {
      await expect(offerOwnership('match-1', { userId: 'owner-uid', name: 'Eu' })).rejects.toThrow(
        OfferGoneError,
      );
    });
  });

  describe('cancelOwnershipOffer', () => {
    beforeEach(() => {
      store.set('matches/match-1', { ...storedMatch(), ...offer('o1', 'u2', 'Bia') });
    });

    it('withdraws the offer the owner saw', async () => {
      await cancelOwnershipOffer('match-1', seen('o1'));

      expect(storedMatch()).toMatchObject(NO_OFFER);
    });

    it('refuses, leaving a new offer that reuses its id', async () => {
      await expect(
        cancelOwnershipOffer('match-1', seen('o1', 'u2', new Date('2026-12-18T11:00:00Z'))),
      ).rejects.toThrow(OfferGoneError);

      expect(storedMatch()).toMatchObject({ offerId: 'o1' });
    });

    it('refuses, leaving an offer that replaced it', async () => {
      await expect(cancelOwnershipOffer('match-1', seen('o0'))).rejects.toThrow(OfferGoneError);

      expect(storedMatch()).toMatchObject({ offerId: 'o1' });
    });
  });

  describe('declineOwnershipOffer', () => {
    beforeEach(() => {
      store.set('matches/match-1', { ...storedMatch(), ...offer('o1', 'u2', 'Bia') });
    });

    it('withdraws the offer the user saw', async () => {
      await declineOwnershipOffer('match-1', 'u2', seen('o1', 'u2'));

      expect(storedMatch()).toMatchObject(NO_OFFER);
    });

    it('refuses, leaving an offer made to someone else', async () => {
      await expect(declineOwnershipOffer('match-1', 'u3', seen('o1', 'u3'))).rejects.toThrow(
        OfferGoneError,
      );

      expect(storedMatch()).toMatchObject({ offerId: 'o1' });
    });

    it('refuses, leaving a newer offer to the same user', async () => {
      await expect(declineOwnershipOffer('match-1', 'u2', seen('o0', 'u2'))).rejects.toThrow(
        OfferGoneError,
      );

      expect(storedMatch()).toMatchObject({ offerId: 'o1' });
    });
  });

  describe('acceptOwnershipOffer', () => {
    beforeEach(() => {
      store.set('matches/match-1', {
        ...storedMatch(),
        memberIds: ['owner-uid', 'u9'],
        ...offer('o1', 'u2', 'Bia'),
      });
    });

    it('makes the user the owner and a member, and clears the offer', async () => {
      await acceptOwnershipOffer('match-1', 'u2', seen('o1', 'u2'));

      expect(storedMatch()).toMatchObject({ owner: 'u2', ...NO_OFFER });
      expect(storedMatch().memberIds).toContain('u2');
    });

    describe('when the former owner does not play', () => {
      it('takes them off the members', async () => {
        await acceptOwnershipOffer('match-1', 'u2', seen('o1', 'u2'));

        expect(storedMatch().memberIds).toEqual(['u9', 'u2']);
      });
    });

    describe('when the former owner plays', () => {
      it('keeps them among the members', async () => {
        store.set('matches/match-1', {
          ...storedMatch(),
          players: {
            ...storedMatch().players,
            'owner-uid': { ...playerDoc(4), kind: 'user', userId: 'owner-uid' },
          },
        });

        await acceptOwnershipOffer('match-1', 'u2', seen('o1', 'u2'));

        expect(storedMatch().memberIds).toEqual(['owner-uid', 'u9', 'u2']);
      });
    });

    describe('when a guest is keyed by the former owner id', () => {
      it('takes the former owner off the members', async () => {
        store.set('matches/match-1', {
          ...storedMatch(),
          players: { ...storedMatch().players, 'owner-uid': playerDoc(4) },
        });

        await acceptOwnershipOffer('match-1', 'u2', seen('o1', 'u2'));

        expect(storedMatch().memberIds).toEqual(['u9', 'u2']);
      });
    });

    it('refuses an offer made to someone else', async () => {
      await expect(acceptOwnershipOffer('match-1', 'u3', seen('o1', 'u3'))).rejects.toThrow(
        OfferGoneError,
      );
      expect(storedMatch().owner).toBe('owner-uid');
    });

    it('refuses a new offer that reuses the id of the one the user saw', async () => {
      store.set('matches/match-1', {
        ...storedMatch(),
        ...offer('o1', 'u2', 'Bia', new Date('2026-12-18T13:00:00Z')),
      });

      await expect(acceptOwnershipOffer('match-1', 'u2', seen('o1'))).rejects.toThrow(
        OfferGoneError,
      );
      expect(storedMatch().owner).toBe('owner-uid');
    });

    it('refuses an offer that was replaced, even by one to the same user', async () => {
      await expect(acceptOwnershipOffer('match-1', 'u2', seen('o0', 'u2'))).rejects.toThrow(
        OfferGoneError,
      );
      expect(storedMatch()).toMatchObject({ owner: 'owner-uid', offerId: 'o1' });
    });
  });

  describe('renamePlayer', () => {
    it('renames the record the owner saw', async () => {
      await renamePlayer('match-1', buildPlayer({ id: 'p1', seat: 1 }), '  Ana ');

      expect(storedMatch().players.p1.name).toBe('Ana');
    });

    it('refuses a record that was replaced since the owner saw it', async () => {
      const stale = buildPlayer({ id: 'p1', seat: 1, joinedAt: new Date(0) });

      await expect(renamePlayer('match-1', stale, 'Ana')).rejects.toThrow(StalePlayerError);
      expect(storedMatch().players.p1.name).toBe('Player 1');
    });
  });

  describe('setGuestAvatar', () => {
    const avatar = 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc';

    it("sets the guest's avatar", async () => {
      await setGuestAvatar('match-1', buildPlayer({ id: 'p1', seat: 1 }), avatar);

      expect(storedMatch().players.p1.photoURL).toBe(avatar);
    });

    it('goes back to the initials with no avatar', async () => {
      await setGuestAvatar('match-1', buildPlayer({ id: 'p1', seat: 1 }), avatar);
      await setGuestAvatar('match-1', buildPlayer({ id: 'p1', seat: 1 }), null);

      expect(storedMatch().players.p1.photoURL).toBeNull();
    });

    it('refuses a user player', async () => {
      const stored = storedMatch();

      store.set('matches/match-1', {
        ...stored,
        players: { ...stored.players, p1: { ...stored.players.p1, kind: 'user', userId: 'p1' } },
      });

      await expect(
        setGuestAvatar('match-1', buildPlayer({ id: 'p1', seat: 1 }), avatar),
      ).rejects.toThrow(NotGuestError);
    });

    it('refuses a record that was replaced since the owner saw it', async () => {
      const stale = buildPlayer({ id: 'p1', seat: 1, joinedAt: new Date(0) });

      await expect(setGuestAvatar('match-1', stale, avatar)).rejects.toThrow(StalePlayerError);
    });
  });

  describe('setStartingScore', () => {
    beforeEach(() => {
      const stored = storedMatch();

      store.set('matches/match-1', {
        ...stored,
        players: { ...stored.players, p2: { ...stored.players.p2, lateJoiner: true } },
      });
    });

    it("sets a late joiner's starting score, rounded", async () => {
      const late = buildPlayer({ id: 'p2', seat: 2, lateJoiner: true });

      await setStartingScore('match-1', late, -14.6);

      expect(storedMatch().players.p2.startingScore).toBe(-15);
    });

    it('refuses a player who is not a late joiner', async () => {
      await expect(
        setStartingScore('match-1', buildPlayer({ id: 'p1', seat: 1 }), 10),
      ).rejects.toThrow(NotLateJoinerError);
      expect(storedMatch().players.p1.startingScore).toBe(0);
    });

    it('refuses a record that was replaced since the owner saw it', async () => {
      const stale = buildPlayer({ id: 'p2', seat: 2, lateJoiner: true, joinedAt: new Date(0) });

      await expect(setStartingScore('match-1', stale, 10)).rejects.toThrow(StalePlayerError);
      expect(storedMatch().players.p2.startingScore).toBe(0);
    });
  });

  describe('moveSeat', () => {
    const seats = (): Record<string, number> =>
      Object.fromEntries(
        Object.entries(storedMatch().players as Record<string, DocumentData>).map(
          ([id, player]) => [id, player.seat as number],
        ),
      );

    describe('with a move of a few seats', () => {
      it('gives the player the new seat and moves the players in between', async () => {
        seatTwenty();

        const seen = Array.from({ length: 20 }, (_, index) =>
          buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
        );

        await moveSeat('match-1', seen, 'p6', 0);

        expect(seats()).toMatchObject({ p6: 4, p4: 5, p5: 6, p7: 7 });
      });
    });

    describe('with a move across a full table', () => {
      it('ends with the same order as a single move, in hops', async () => {
        seatTwenty();

        const seen = Array.from({ length: 20 }, (_, index) =>
          buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
        );
        const expected = Object.fromEntries(
          ['p23', ...Array.from({ length: 19 }, (_, index) => `p${index + 4}`)].map((id, index) => [
            id,
            index + 4,
          ]),
        );

        await moveSeat('match-1', seen, 'p23', 0);

        expect(seats()).toEqual({ p3: 3, ...expected });
      });
    });

    it('keeps the seat of a player who left', async () => {
      seatTwenty();

      const seen = Array.from({ length: 20 }, (_, index) =>
        buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
      );

      await moveSeat('match-1', seen, 'p4', 19);

      expect(seats().p3).toBe(3);
      expect(seats().p4).toBe(23);
    });

    it('refuses a move from a table that changed since the owner saw it', async () => {
      const stale = [buildPlayer({ id: 'p1', seat: 2 }), buildPlayer({ id: 'p2', seat: 1 })];

      await expect(moveSeat('match-1', stale, 'p1', 0)).rejects.toThrow(StalePlayerError);
    });

    it('leaves the reservation free after saving a long move in hops', async () => {
      seatTwenty();

      const seen = Array.from({ length: 20 }, (_, index) =>
        buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
      );

      await moveSeat('match-1', seen, 'p23', 0);

      expect(storedMatch().seatMove).toBeNull();
      expect(storedMatch().seatMoveAt).toBe(NOW);
      expect(storedMatch().seatMoveBy).toBeNull();
    });

    it('reports the complete order after each intermediate hop', async () => {
      seatTwenty();

      const seen = Array.from({ length: 20 }, (_, index) =>
        buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
      );
      const hops: Array<readonly MatchPlayer[]> = [];
      const holders: unknown[] = [];

      await moveSeat('match-1', seen, 'p23', 0, (order) => {
        hops.push(order);
        holders.push(storedMatch().seatMoveBy);
      });

      expect(hops).toHaveLength(2);
      expect(hops[0]?.find((player) => player.id === 'p23')?.seat).toBe(14);
      expect(hops[1]?.find((player) => player.id === 'p23')?.seat).toBe(5);
      expect(holders).toEqual(['owner-uid', 'owner-uid']);
    });

    it('refuses a long move while another session holds the table', async () => {
      seatTwenty();
      store.set('matches/match-1', {
        ...storedMatch(),
        seatMove: 'other-move',
        seatMoveAt: new Date(),
      });

      const seen = Array.from({ length: 20 }, (_, index) =>
        buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
      );

      await expect(moveSeat('match-1', seen, 'p23', 0)).rejects.toThrow(SeatMoveInProgressError);
      expect(storedMatch().players.p23.seat).toBe(23);
      expect(storedMatch().seatMove).toBe('other-move');
    });

    it('takes over a reservation left behind by an abandoned move', async () => {
      seatTwenty();
      store.set('matches/match-1', {
        ...storedMatch(),
        seatMove: 'old-move',
        seatMoveAt: new Date(0),
      });

      const seen = Array.from({ length: 20 }, (_, index) =>
        buildPlayer({ id: `p${index + 4}`, seat: index + 4 }),
      );

      await moveSeat('match-1', seen, 'p23', 0);

      expect(storedMatch().players.p23.seat).toBe(4);
      expect(storedMatch().seatMove).toBeNull();
    });
  });

  describe('saveSeats', () => {
    const seen = [buildPlayer({ id: 'p1', seat: 1 }), buildPlayer({ id: 'p2', seat: 2 })];

    it('saves the seats of the records the owner saw', async () => {
      await saveSeats('match-1', seen, [
        buildPlayer({ id: 'p2', seat: 1 }),
        buildPlayer({ id: 'p1', seat: 2 }),
      ]);

      expect(storedMatch().players.p1.seat).toBe(2);
      expect(storedMatch().players.p2.seat).toBe(1);
    });

    it('refuses an order with a record replaced since the owner saw it', async () => {
      const order = [
        buildPlayer({ id: 'p2', seat: 1 }),
        buildPlayer({ id: 'p1', seat: 2, joinedAt: new Date(0) }),
      ];

      await expect(saveSeats('match-1', seen, order)).rejects.toThrow(StalePlayerError);
      expect(storedMatch().players.p1.seat).toBe(1);
    });

    it('refuses an order made before a player came back to the table', async () => {
      store.set('matches/match-1', { ...storedMatch(), activePlayerIds: ['p1', 'p2', 'p3'] });

      await expect(
        saveSeats('match-1', seen, [
          buildPlayer({ id: 'p2', seat: 1 }),
          buildPlayer({ id: 'p1', seat: 2 }),
        ]),
      ).rejects.toThrow(StalePlayerError);
      expect(storedMatch().players.p1.seat).toBe(1);
    });

    it('refuses an order made before the seats changed', async () => {
      const players = storedMatch().players;

      store.set('matches/match-1', {
        ...storedMatch(),
        players: { ...players, p1: { ...players.p1, seat: 2 }, p2: { ...players.p2, seat: 1 } },
      });

      await expect(
        saveSeats('match-1', seen, [
          buildPlayer({ id: 'p2', seat: 1 }),
          buildPlayer({ id: 'p1', seat: 2 }),
        ]),
      ).rejects.toThrow(StalePlayerError);
    });

    it('refuses while another session holds the table', async () => {
      store.set('matches/match-1', {
        ...storedMatch(),
        seatMove: 'other-move',
        seatMoveAt: new Date(),
      });

      await expect(
        saveSeats('match-1', seen, [
          buildPlayer({ id: 'p2', seat: 1 }),
          buildPlayer({ id: 'p1', seat: 2 }),
        ]),
      ).rejects.toThrow(SeatMoveInProgressError);
      expect(storedMatch().players.p1.seat).toBe(1);
    });

    it('clears an abandoned reservation with the new order', async () => {
      store.set('matches/match-1', {
        ...storedMatch(),
        seatMove: 'old-move',
        seatMoveAt: new Date(0),
      });

      await saveSeats('match-1', seen, [
        buildPlayer({ id: 'p2', seat: 1 }),
        buildPlayer({ id: 'p1', seat: 2 }),
      ]);

      expect(storedMatch().players.p2.seat).toBe(1);
      expect(storedMatch().seatMove).toBeNull();
      expect(storedMatch().seatMoveAt).toBeNull();
    });
  });

  describe('rejoinPlayer', () => {
    beforeEach(() => {
      store.set('matches/match-1', { ...storedMatch(), status: 'players joining' });
    });

    it('brings back a player who left and counts them', async () => {
      await rejoinPlayer('match-1', 'p3');

      expect(storedMatch().activePlayerIds).toContain('p3');
      expect(storedMatch().activePlayerIds).toHaveLength(3);
    });

    it('counts a player brought back twice only once', async () => {
      await rejoinPlayer('match-1', 'p3');
      await rejoinPlayer('match-1', 'p3');

      expect(storedMatch().activePlayerIds).toHaveLength(3);
    });

    it('refuses to bring back a player to a table of 20', async () => {
      seatTwenty();

      await expect(rejoinPlayer('match-1', 'p3')).rejects.toThrow(MatchFullError);
      expect(storedMatch().activePlayerIds).not.toContain('p3');
    });

    it('refuses to bring back a player once the match is under way', async () => {
      store.set('matches/match-1', { ...storedMatch(), status: 'awaiting' });

      await expect(rejoinPlayer('match-1', 'p3')).rejects.toThrow(PlayersNotJoiningError);
      expect(storedMatch().activePlayerIds).not.toContain('p3');
    });
  });
});

describe('hand operations', () => {
  beforeEach(() => {
    store.clear();
    store.set('matches/match-1', {
      owner: 'owner-uid',
      status: 'bidding',
      settings: {
        zeroBidScores: false,
        zeroBidPoints: 5,
        bidSumRule: 'mustNotEqual',
      },
      players: { p1: playerDoc(1), p2: playerDoc(2) },
      memberIds: ['owner-uid'],
      currentHandId: 'h0',
      handsPlayed: 0,
      activePlayerIds: ['p1', 'p2'],
      lastSeat: 2,
    });
    store.set('matches/match-1/hands/h0', handDoc());
  });

  describe('startHand', () => {
    const newHand = { index: 1, cardsPerHand: 2, leadPlayer: 'p2', players: ['p1', 'p2'] };

    function betweenHands(): void {
      store.set('matches/match-1', {
        ...storedMatch(),
        status: 'awaiting',
        currentHandId: null,
        handsPlayed: 1,
      });
    }

    it('refuses to deal while a hand is in progress', async () => {
      await expect(startHand('match-1', newHand)).rejects.toThrow(StaleHandError);
    });

    it('refuses to deal while a move to another seat is being saved', async () => {
      betweenHands();
      store.set('matches/match-1', {
        ...storedMatch(),
        seatMove: 'move-1',
        seatMoveAt: new Date(),
      });

      await expect(startHand('match-1', newHand)).rejects.toThrow(SeatMoveInProgressError);
      expect(storedMatch().currentHandId).toBeNull();
      expect(storedMatch().seatMove).toBe('move-1');
    });

    it('deals and clears a reservation left behind by an abandoned move', async () => {
      betweenHands();
      store.set('matches/match-1', {
        ...storedMatch(),
        seatMove: 'old-move',
        seatMoveAt: new Date(0),
      });

      await startHand('match-1', newHand);

      expect(storedMatch().currentHandId).not.toBeNull();
      expect(storedMatch().seatMove).toBeNull();
      expect(storedMatch().seatMoveAt).toBeNull();
    });

    it('deals a hand with no bids, points the match at it and opens the bidding', async () => {
      betweenHands();

      await startHand('match-1', newHand);

      const handId = storedMatch().currentHandId as string;
      const dealt = store.get(`matches/match-1/hands/${handId}`) ?? {};

      expect(storedMatch().status).toBe('bidding');
      expect(dealt.bidSum).toBe(0);
      expect(dealt.playerTurn).toBe('p2');
    });

    it('refuses a late deal of a hand already played', async () => {
      betweenHands();

      await expect(startHand('match-1', { ...newHand, index: 0 })).rejects.toThrow(StaleHandError);
    });

    it('refuses more cards than the deck gives each player at the table', async () => {
      betweenHands();

      await expect(startHand('match-1', { ...newHand, cardsPerHand: 41 })).rejects.toThrow(
        InvalidRecordError,
      );
    });

    it('refuses a lead player who is not at the table', async () => {
      betweenHands();

      await expect(startHand('match-1', { ...newHand, leadPlayer: 'p9' })).rejects.toThrow(
        InvalidRecordError,
      );
    });

    it('refuses a deal prepared before the players at the table changed', async () => {
      betweenHands();
      store.set('matches/match-1', { ...storedMatch(), activePlayerIds: ['p1'] });

      await expect(startHand('match-1', newHand)).rejects.toThrow(StaleHandError);
    });
  });

  describe('setTrumpColor', () => {
    it('sets the color of the hand and changes nothing else', async () => {
      const before = { ...storedHand() };

      await setTrumpColor('match-1', 'h0', 'green');

      expect(storedHand()).toEqual({ ...before, trumpColor: 'green' });
    });

    it('sets it in the other phases of the hand too', async () => {
      for (const status of ['playing', 'scoring']) {
        store.set('matches/match-1', { ...storedMatch(), status });
        await setTrumpColor('match-1', 'h0', status === 'playing' ? 'red' : 'blue');
      }

      expect(storedHand().trumpColor).toBe('blue');
    });

    it('clears it', async () => {
      await setTrumpColor('match-1', 'h0', 'green');
      await setTrumpColor('match-1', 'h0', null);

      expect(storedHand().trumpColor).toBeNull();
    });

    it('refuses a hand that is no longer in progress', async () => {
      store.set('matches/match-1', { ...storedMatch(), currentHandId: null });

      await expect(setTrumpColor('match-1', 'h0', 'red')).rejects.toThrow(StaleHandError);
    });
  });

  describe('placeBid', () => {
    it('records the bid, adds it to the bid sum and passes the turn on', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);

      expect(storedHand().entries.p1.bid).toBe(2);
      expect(storedHand().bidSum).toBe(2);
      expect(storedHand().playerTurn).toBe('p2');
    });

    it('refuses a bid out of range', async () => {
      await expect(placeBid('match-1', 'h0', 'p1', 4)).rejects.toThrow(InvalidRecordError);
      await expect(placeBid('match-1', 'h0', 'p1', 1.5)).rejects.toThrow(InvalidRecordError);
    });

    it('refuses a last bid that breaks the bid sum rule', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);

      await expect(placeBid('match-1', 'h0', 'p2', 1)).rejects.toThrow(InvalidRecordError);
      expect(storedHand().entries.p2.bid).toBeNull();
    });

    it('ends the bidding turn after the last bid', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);
      await placeBid('match-1', 'h0', 'p2', 0);

      expect(storedHand().playerTurn).toBeNull();
      expect(storedHand().bidSum).toBe(2);
    });

    it('refuses a bid once the bidding is over', async () => {
      store.set('matches/match-1', { ...storedMatch(), status: 'playing' });

      await expect(placeBid('match-1', 'h0', 'p1', 1)).rejects.toThrow(StaleHandError);
    });

    it('refuses a bid on a hand that is no longer the current one', async () => {
      store.set('matches/match-1', { ...storedMatch(), currentHandId: 'h1' });

      await expect(placeBid('match-1', 'h0', 'p1', 1)).rejects.toThrow(StaleHandError);
    });

    describe('under mustEqual', () => {
      const threePlayers = {
        players: ['p1', 'p2', 'p3'],
        entries: {
          p1: { bid: null, tricksWon: null },
          p2: { bid: null, tricksWon: null },
          p3: { bid: null, tricksWon: null },
        },
      };

      beforeEach(() => {
        const match = storedMatch();

        store.set('matches/match-1', {
          ...match,
          settings: { ...match.settings, bidSumRule: 'mustEqual' },
          players: { ...match.players, p3: playerDoc(3) },
          activePlayerIds: ['p1', 'p2', 'p3'],
        });
        store.set('matches/match-1/hands/h0', handDoc(threePlayers));
      });

      it('leaves the next bid open while more than one player is left', async () => {
        await placeBid('match-1', 'h0', 'p1', 1);

        expect(storedHand().entries.p2.bid).toBeNull();
        expect(storedHand().playerTurn).toBe('p2');
      });

      it('fills in the last bid, so the last player is not asked', async () => {
        await placeBid('match-1', 'h0', 'p1', 1);
        await placeBid('match-1', 'h0', 'p2', 1);

        expect(storedHand().entries.p3.bid).toBe(1);
        expect(storedHand().bidSum).toBe(3);
        expect(storedHand().playerTurn).toBeNull();
      });

      it('fills in zero for everyone left once the bids reach the tricks', async () => {
        await placeBid('match-1', 'h0', 'p1', 3);

        expect(storedHand().entries.p2.bid).toBe(0);
        expect(storedHand().entries.p3.bid).toBe(0);
        expect(storedHand().bidSum).toBe(3);
        expect(storedHand().playerTurn).toBeNull();
      });

      it('fills in the forced bids after a bid the owner records out of turn', async () => {
        await placeBid('match-1', 'h0', 'p3', 3);

        expect(storedHand().entries.p1.bid).toBe(0);
        expect(storedHand().entries.p2.bid).toBe(0);
        expect(storedHand().playerTurn).toBeNull();
      });
    });
  });

  describe('startPlaying', () => {
    it('refuses while bids are missing', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);

      await expect(startPlaying('match-1', 'h0')).rejects.toThrow(StaleHandError);
      expect(storedMatch().status).toBe('bidding');
    });

    it('refuses once the hand has moved on from bidding', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);
      await placeBid('match-1', 'h0', 'p2', 0);
      store.set('matches/match-1', { ...storedMatch(), status: 'scoring' });

      await expect(startPlaying('match-1', 'h0')).rejects.toThrow(StaleHandError);
      expect(storedMatch().status).toBe('scoring');
    });

    it('moves on to playing once the bids are complete and follow the rule', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);
      await placeBid('match-1', 'h0', 'p2', 0);
      await startPlaying('match-1', 'h0');

      expect(storedMatch().status).toBe('playing');
    });
  });

  describe('givePlayerTurn', () => {
    it('clears the bid of the player and takes it off the bid sum', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);
      await givePlayerTurn('match-1', 'h0', 'p1');

      expect(storedHand().entries.p1.bid).toBeNull();
      expect(storedHand().bidSum).toBe(0);
      expect(storedHand().playerTurn).toBe('p1');
    });

    it('leaves the bids alone once play started', async () => {
      await placeBid('match-1', 'h0', 'p1', 2);
      store.set('matches/match-1', { ...storedMatch(), status: 'playing' });

      await expect(givePlayerTurn('match-1', 'h0', 'p1')).rejects.toThrow(StaleHandError);
      expect(storedHand().entries.p1.bid).toBe(2);
    });
  });

  describe('reportTricks', () => {
    it('records the tricks won', async () => {
      await reportTricks('match-1', 'h0', 'p1', 2);

      expect(storedHand().entries.p1.tricksWon).toBe(2);
    });

    it('refuses a result out of range', async () => {
      await expect(reportTricks('match-1', 'h0', 'p1', 4)).rejects.toThrow(InvalidRecordError);
    });
  });

  describe('closeHand', () => {
    const complete = { entries: { p1: { bid: 1, tricksWon: 2 }, p2: { bid: 1, tricksWon: 1 } } };

    function scoring(): void {
      store.set('matches/match-1', { ...storedMatch(), status: 'scoring' });
    }

    it('refuses while bids are missing, even with the tricks adding up', async () => {
      scoring();
      store.set(
        'matches/match-1/hands/h0',
        handDoc({ entries: { p1: { bid: 1, tricksWon: 2 }, p2: { bid: null, tricksWon: 1 } } }),
      );

      await expect(closeHand('match-1', 'h0')).rejects.toThrow(StaleHandError);
    });

    it('refuses unless the results are being reported', async () => {
      store.set('matches/match-1/hands/h0', handDoc(complete));

      await expect(closeHand('match-1', 'h0')).rejects.toThrow(StaleHandError);
    });

    it('closes a complete hand, clears the pointer, counts the hand and awaits the next', async () => {
      scoring();
      store.set('matches/match-1/hands/h0', handDoc(complete));

      await closeHand('match-1', 'h0');

      expect(storedHand().closedAt).toBe(NOW);
      expect(storedMatch().currentHandId).toBeNull();
      expect(storedMatch().handsPlayed).toBe(1);
      expect(storedMatch().status).toBe(MatchStatus.AWAITING);
    });

    it('never ends the match by itself, however many hands were played', async () => {
      store.set('matches/match-1', { ...storedMatch(), status: 'scoring', handsPlayed: 30 });
      store.set('matches/match-1/hands/h0', handDoc(complete));

      await closeHand('match-1', 'h0');

      expect(storedMatch().status).toBe(MatchStatus.AWAITING);
    });
  });

  describe('startScoring', () => {
    it('opens the reporting of the hand being played', async () => {
      store.set('matches/match-1', { ...storedMatch(), status: 'playing' });

      await startScoring('match-1', 'h0');

      expect(storedMatch().status).toBe(MatchStatus.SCORING);
    });

    it('refuses for a hand that is no longer the current one', async () => {
      store.set('matches/match-1', { ...storedMatch(), status: 'playing', currentHandId: 'h1' });

      await expect(startScoring('match-1', 'h0')).rejects.toThrow(StaleHandError);
    });

    it('refuses while the hand is still in bidding', async () => {
      await expect(startScoring('match-1', 'h0')).rejects.toThrow(StaleHandError);
      expect(storedMatch().status).toBe('bidding');
    });
  });

  describe('cancelHand', () => {
    it('discards the current hand and clears the pointer', async () => {
      await cancelHand('match-1', 'h0');

      expect(store.has('matches/match-1/hands/h0')).toBe(false);
      expect(storedMatch().currentHandId).toBeNull();
    });
  });

  describe('correctEntries', () => {
    beforeEach(() => {
      store.set(
        'matches/match-1/hands/h0',
        handDoc({
          entries: { p1: { bid: 1, tricksWon: 2 }, p2: { bid: 1, tricksWon: 1 } },
          bidSum: 2,
          closedAt: new Date(),
        }),
      );
    });

    it('saves a correction that keeps a closed hand adding up, and its bid sum', async () => {
      await correctEntries('match-1', 'h0', {
        p1: { bid: { from: 1, to: 2 }, tricksWon: { from: 2, to: 1 } },
        p2: { bid: { from: 1, to: 0 }, tricksWon: { from: 1, to: 2 } },
      });

      expect(storedHand().entries.p1).toEqual({ bid: 2, tricksWon: 1 });
      expect(storedHand().bidSum).toBe(2);
    });

    it('writes only the fields edited, keeping corrections made meanwhile', async () => {
      store.set('matches/match-1/hands/h0', {
        ...storedHand(),
        entries: { p1: { bid: 1, tricksWon: 2 }, p2: { bid: 0, tricksWon: 1 } },
      });

      await correctEntries('match-1', 'h0', { p1: { bid: { from: 1, to: 0 } } });

      expect(storedHand().entries.p2).toEqual({ bid: 0, tricksWon: 1 });
      expect(storedHand().bidSum).toBe(0);
    });

    it('refuses a correction based on a value that changed meanwhile', async () => {
      await expect(
        correctEntries('match-1', 'h0', { p1: { bid: { from: 0, to: 2 } } }),
      ).rejects.toThrow(StaleHandError);
      expect(storedHand().entries.p1.bid).toBe(1);
    });

    it('refuses a correction that breaks a closed hand', async () => {
      await expect(
        correctEntries('match-1', 'h0', { p1: { tricksWon: { from: 2, to: 0 } } }),
      ).rejects.toThrow(InvalidRecordError);
      expect(storedHand().entries.p1.tricksWon).toBe(2);
    });

    it('refuses a record out of range', async () => {
      await expect(
        correctEntries('match-1', 'h0', { p1: { bid: { from: 1, to: 9 } } }),
      ).rejects.toThrow(InvalidRecordError);
    });
  });
});

describe('entryEdits', () => {
  it('lists only the fields that changed, with the value they had', () => {
    expect(
      entryEdits(
        { p1: { bid: 1, tricksWon: 2 }, p2: { bid: 0, tricksWon: 1 } },
        { p1: { bid: 1, tricksWon: 3 }, p2: { bid: 0, tricksWon: 1 } },
      ),
    ).toEqual({ p1: { tricksWon: { from: 2, to: 3 } } });
  });
});

/**
 * Seats three players in `match-1`, still joining.
 */
function seatThreeWhileJoining(): void {
  store.clear();
  store.set('matches/match-1', {
    owner: 'owner-uid',
    status: 'players joining',
    settings: {
      zeroBidScores: false,
      zeroBidPoints: 5,
      bidSumRule: 'free',
      lateJoinStartingScore: 0,
    },
    players: { p1: playerDoc(1), p2: playerDoc(2), p3: playerDoc(3) },
    memberIds: ['owner-uid'],
    currentHandId: null,
    handsPlayed: 0,
    activePlayerIds: ['p1', 'p2', 'p3'],
    lastSeat: 3,
  });
}

describe('startMatch', () => {
  beforeEach(seatThreeWhileJoining);

  it('moves the match on to the first deal', async () => {
    await startMatch('match-1');

    expect(storedMatch().status).toBe(MatchStatus.AWAITING);
  });

  it('refuses with too few players at the table', async () => {
    store.set('matches/match-1', { ...storedMatch(), activePlayerIds: ['p1'] });

    await expect(startMatch('match-1')).rejects.toThrow(StaleHandError);
  });

  it('refuses a match that already started', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'awaiting' });

    await expect(startMatch('match-1')).rejects.toThrow(StaleHandError);
  });
});

describe('updateMatchDetails', () => {
  beforeEach(seatThreeWhileJoining);

  const settings = () => ({ ...storedMatch().settings, zeroBidScores: true, zeroBidPoints: -10 });

  it('saves the name and the settings while players are joining', async () => {
    await updateMatchDetails('match-1', { name: 'Domingo', settings: settings() });

    expect(storedMatch().name).toBe('Domingo');
    expect(storedMatch().settings).toMatchObject({ zeroBidScores: true, zeroBidPoints: -10 });
  });

  it('saves the settings after the start, before the first deal', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'awaiting' });

    await updateMatchDetails('match-1', { settings: settings() });

    expect(storedMatch().settings.zeroBidPoints).toBe(-10);
  });

  describe('once a hand was dealt', () => {
    it.each([
      ['in progress', { currentHandId: 'h0', handsPlayed: 0 }],
      ['played', { currentHandId: null, handsPlayed: 1 }],
    ])('refuses the settings with a hand %s', async (_, state) => {
      store.set('matches/match-1', { ...storedMatch(), status: 'awaiting', ...state });

      await expect(updateMatchDetails('match-1', { settings: settings() })).rejects.toThrow(
        SettingsLockedError,
      );
      expect(storedMatch().settings.zeroBidScores).toBe(false);
    });

    it('still saves the name', async () => {
      store.set('matches/match-1', { ...storedMatch(), status: 'awaiting', handsPlayed: 3 });

      await updateMatchDetails('match-1', { name: 'Domingo' });

      expect(storedMatch().name).toBe('Domingo');
    });
  });
});

describe('reopenMatch', () => {
  beforeEach(seatThreeWhileJoining);

  it('takes the match back to receiving players', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'closed' });

    await reopenMatch('match-1', null);

    expect(storedMatch().status).toBe(MatchStatus.PLAYERS_JOINING);
  });

  it('discards the hand that was in progress', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'closed', currentHandId: 'h0' });
    store.set('matches/match-1/hands/h0', handDoc());

    await reopenMatch('match-1', 'h0');

    expect(store.has('matches/match-1/hands/h0')).toBe(false);
    expect(storedMatch().currentHandId).toBeNull();
  });

  it('keeps a hand other than the one the owner saw', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'closed', currentHandId: 'h1' });
    store.set('matches/match-1/hands/h1', handDoc());

    await expect(reopenMatch('match-1', 'h0')).rejects.toThrow(StaleHandError);
    expect(store.has('matches/match-1/hands/h1')).toBe(true);
  });

  it.each([
    ['is no longer closed', { status: 'bidding', currentHandId: 'h0' }],
    ['has a closed hand', { status: 'closed', handsPlayed: 1 }],
  ])('refuses when the match %s', async (_, changes) => {
    store.set('matches/match-1', { ...storedMatch(), ...changes });

    await expect(reopenMatch('match-1', storedMatch().currentHandId)).rejects.toThrow(
      StaleHandError,
    );
    expect(storedMatch()).toMatchObject(changes);
  });
});

describe('deleteMatch', () => {
  const seen = { status: MatchStatus.CLOSED, currentHandId: null, handsPlayed: 2 };

  beforeEach(() => {
    seatThreeWhileJoining();
    store.set('matches/match-1', {
      ...storedMatch(),
      status: 'closed',
      currentHandId: null,
      handsPlayed: 2,
      players: { ...storedMatch().players, u9: { ...playerDoc(9), kind: 'user', userId: 'u9' } },
    });
    store.set('matches/match-1/hands/h0', handDoc());
    store.set('matches/match-1/hands/h1', handDoc({ index: 1 }));
    store.set('matches/match-1/private/code', { code: 'K7M2QX' });
    store.set('matches/match-1/joins/u9', { code: 'K7M2QX' });
    store.set('matchCodes/K7M2QX', { matchId: 'match-1' });
    store.set('matches/match-2', { status: 'closed' });
    store.set('matches/match-2/hands/h0', handDoc());
  });

  it('deletes the match with everything in it, and no other', async () => {
    await deleteMatch('match-1', seen);

    expect([...store.keys()].sort()).toEqual(['matches/match-2', 'matches/match-2/hands/h0']);
  });

  it('gives up the public code of a match from an earlier version', async () => {
    store.delete('matches/match-1/private/code');
    store.set('matches/match-1', { ...storedMatch(), code: 'K7M2QX' });

    await deleteMatch('match-1', seen);

    expect(store.has('matchCodes/K7M2QX')).toBe(false);
  });

  it('refuses when the match is no longer closed', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'players joining' });

    await expect(deleteMatch('match-1', seen)).rejects.toThrow(StaleHandError);
    expect(store.has('matches/match-1/hands/h0')).toBe(true);
  });

  it('keeps everything when the hands can not be read', async () => {
    failures.push(OFFLINE);

    await expect(deleteMatch('match-1', seen)).rejects.toThrow(OFFLINE);
    expect(store.has('matches/match-1')).toBe(true);
  });

  it.each([
    ['dealt', { currentHandId: 'h2' }],
    ['finished', { handsPlayed: 3 }],
  ])('refuses when a hand was %s since the owner saw the match', async (_, changes) => {
    store.set('matches/match-1', { ...storedMatch(), ...changes });

    await expect(deleteMatch('match-1', seen)).rejects.toThrow(StaleHandError);
    expect(store.has('matches/match-1')).toBe(true);
  });
});

describe('setStatus', () => {
  beforeEach(seatThreeWhileJoining);

  const joining = { status: MatchStatus.PLAYERS_JOINING, currentHandId: null, handsPlayed: 0 };

  it('sets the status when the match is as the owner saw it', async () => {
    await setStatus('match-1', MatchStatus.CLOSED, joining);

    expect(storedMatch().status).toBe(MatchStatus.CLOSED);
  });

  it('refuses when the status changed since the owner saw it', async () => {
    store.set('matches/match-1', { ...storedMatch(), status: 'awaiting' });

    await expect(setStatus('match-1', MatchStatus.CLOSED, joining)).rejects.toThrow(StaleHandError);
    expect(storedMatch().status).toBe('awaiting');
  });

  it('refuses when a new hand started since the owner saw the match', async () => {
    const seen = { status: MatchStatus.BIDDING, currentHandId: 'h0', handsPlayed: 0 };

    store.set('matches/match-1', { ...storedMatch(), status: 'bidding', currentHandId: 'h1' });

    await expect(setStatus('match-1', MatchStatus.CLOSED, seen)).rejects.toThrow(StaleHandError);
    expect(storedMatch().status).toBe('bidding');
  });

  it('refuses when a hand was played since the owner saw the match', async () => {
    const seen = { status: MatchStatus.AWAITING, currentHandId: null, handsPlayed: 0 };

    store.set('matches/match-1', { ...storedMatch(), status: 'awaiting', handsPlayed: 1 });

    await expect(setStatus('match-1', MatchStatus.CLOSED, seen)).rejects.toThrow(StaleHandError);
    expect(storedMatch().status).toBe('awaiting');
  });

  describe('out of the joining', () => {
    it('starts the match, as starting does', async () => {
      await setStatus('match-1', MatchStatus.AWAITING, joining);

      expect(storedMatch().status).toBe(MatchStatus.AWAITING);
    });

    it('refuses with too few players at the table', async () => {
      store.set('matches/match-1', { ...storedMatch(), activePlayerIds: ['p1'] });

      await expect(setStatus('match-1', MatchStatus.AWAITING, joining)).rejects.toThrow(
        InvalidRecordError,
      );
      expect(storedMatch().status).toBe(MatchStatus.PLAYERS_JOINING);
    });

    it('closes even with too few players at the table', async () => {
      store.set('matches/match-1', { ...storedMatch(), activePlayerIds: ['p1'] });

      await setStatus('match-1', MatchStatus.CLOSED, joining);

      expect(storedMatch().status).toBe(MatchStatus.CLOSED);
    });
  });

  describe('to playing', () => {
    const bidding = { status: MatchStatus.BIDDING, currentHandId: 'h0', handsPlayed: 0 };

    beforeEach(() => {
      store.set('matches/match-1', { ...storedMatch(), status: 'bidding', currentHandId: 'h0' });
    });

    it('starts the play when every bid is in and keeps the bid sum rule', async () => {
      store.set(
        'matches/match-1/hands/h0',
        handDoc({
          players: ['p1', 'p2', 'p3'],
          entries: {
            p1: { bid: 1, tricksWon: null },
            p2: { bid: 0, tricksWon: null },
            p3: { bid: 1, tricksWon: null },
          },
          bidSum: 2,
        }),
      );

      await setStatus('match-1', MatchStatus.PLAYING, bidding);

      expect(storedMatch().status).toBe(MatchStatus.PLAYING);
      expect(storedHand().playerTurn).toBeNull();
    });

    it.each([
      ['mustNotEqual', [1, 0, 2]],
      ['mustEqual', [1, 0, 1]],
    ])('refuses complete bids that break the %s rule', async (bidSumRule, bids) => {
      const [p1, p2, p3] = bids.map((bid) => ({ bid, tricksWon: null }));

      store.set('matches/match-1', {
        ...storedMatch(),
        settings: { ...storedMatch().settings, bidSumRule },
      });
      store.set(
        'matches/match-1/hands/h0',
        handDoc({
          players: ['p1', 'p2', 'p3'],
          entries: { p1, p2, p3 },
          bidSum: bids.reduce((sum, bid) => sum + bid, 0),
        }),
      );

      await expect(setStatus('match-1', MatchStatus.PLAYING, bidding)).rejects.toThrow(
        InvalidRecordError,
      );
      expect(storedMatch().status).toBe('bidding');
      expect(storedHand().playerTurn).toBe('p1');
    });

    it('refuses while a bid is missing', async () => {
      store.set('matches/match-1/hands/h0', handDoc({ players: ['p1', 'p2', 'p3'] }));

      await expect(setStatus('match-1', MatchStatus.PLAYING, bidding)).rejects.toThrow(
        InvalidRecordError,
      );
      expect(storedMatch().status).toBe('bidding');
    });

    it('refuses without a current hand', async () => {
      const seen = { status: MatchStatus.AWAITING, currentHandId: null, handsPlayed: 0 };

      store.set('matches/match-1', { ...storedMatch(), status: 'awaiting', currentHandId: null });

      await expect(setStatus('match-1', MatchStatus.PLAYING, seen)).rejects.toThrow(
        InvalidRecordError,
      );
    });
  });
});
