import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const OWNER = 'owner';
const ALICE = 'alice';
const BOB = 'bob';
const CODE = 'K7M2QX';
const joinedAt = Timestamp.fromDate(new Date('2026-12-15T20:00:00Z'));
const AVATAR = 'https://api.dicebear.com/10.x';

/**
 * A reservation stamp that is still live when the rules evaluate the write.
 */
function liveMoveTime(): Timestamp {
  return Timestamp.fromMillis(Date.now());
}

let env: RulesTestEnvironment;

const settings = {
  zeroBidScores: false,
  zeroBidPoints: 5,
  bidSumRule: 'free',
};

function userPlayer(id: string, seat: number) {
  return {
    kind: 'user',
    name: id,
    userId: id,
    photoURL: null,
    seat,
    startingScore: 0,
    lateJoiner: false,
    joinedAt,
  };
}

function guestPlayer(seat: number) {
  return {
    kind: 'guest',
    name: `Guest ${seat}`,
    userId: null,
    photoURL: null,
    seat,
    startingScore: 0,
    lateJoiner: false,
    joinedAt,
  };
}

function newMatch(owner = OWNER) {
  return {
    name: 'Natal',
    owner,
    createdBy: owner,
    createdAt: serverTimestamp(),
    status: 'players joining',
    settings,
    players: {},
    memberIds: [owner],
    currentHandId: null,
    handsPlayed: 0,
    activePlayerIds: [],
    lastSeat: 0,
  };
}

/**
 * The sum of the bids placed in `entries`, as the hand's `bidSum` keeps it.
 */
function bidSumOf(entries: unknown) {
  return Object.values((entries ?? {}) as Record<string, { bid: null | number }>).reduce(
    (sum, entry) => sum + (entry.bid ?? 0),
    0,
  );
}

/**
 * Seeds a match in `status` with Alice (user) and a guest, and an open hand
 * `h0`.
 */
async function seed(status: string, hand: Record<string, unknown> = {}) {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'matches/m1'), {
      ...newMatch(),
      createdAt: joinedAt,
      status,
      players: { [ALICE]: userPlayer(ALICE, 1), g2: guestPlayer(2) },
      memberIds: [OWNER, ALICE],
      currentHandId: 'h0',
      activePlayerIds: [ALICE, 'g2'],
      lastSeat: 2,
    });

    await setDoc(doc(db, 'matches/m1/hands/h0'), {
      index: 0,
      cardsPerHand: 2,
      leadPlayer: ALICE,
      playerTurn: ALICE,
      players: [ALICE, 'g2'],
      entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
      createdAt: joinedAt,
      closedAt: null,
      bidSum: bidSumOf(hand.entries),
      ...hand,
    });
  });
}

/**
 * Stores the code of `m1`, as the app keeps it.
 */
async function storeCode() {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'matches/m1/private/code'), { code: CODE });
    await setDoc(doc(db, `matchCodes/${CODE}`), { matchId: 'm1' });
  });
}

/**
 * Changes the match `m1` directly, as a setup step the rules don't judge.
 */
async function updateMatch(changes: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'matches/m1'), changes);
  });
}

/**
 * Replaces the players of `m1` with `records` guests, `g1`, `g2`, … in seats 1,
 * 2, …, of whom the last `active` are at the table. Returns their ids.
 */
async function seatGuests(records: number, active: number): Promise<string[]> {
  const players: Record<string, unknown> = {};
  const ids: string[] = [];

  for (let seat = 1; seat <= records; seat += 1) {
    players[`g${seat}`] = guestPlayer(seat);

    if (seat > records - active) {
      ids.push(`g${seat}`);
    }
  }

  await updateMatch({ players, activePlayerIds: ids, lastSeat: records });

  return ids;
}

function db(userId?: string) {
  return userId
    ? env.authenticatedContext(userId).firestore()
    : env.unauthenticatedContext().firestore();
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-trunfo-rules',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8') },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
});

afterAll(async () => {
  await env.cleanup();
});

describe('matches', () => {
  describe('read', () => {
    it('lets a signed-out visitor read the scoreboard', async () => {
      await seed('bidding');
      await assertSucceeds(getDoc(doc(db(), 'matches/m1')));
      await assertSucceeds(getDoc(doc(db(), 'matches/m1/hands/h0')));
    });

    it('lets a member list their own matches', async () => {
      await seed('bidding');
      await assertSucceeds(
        getDocs(
          query(collection(db(ALICE), 'matches'), where('memberIds', 'array-contains', ALICE)),
        ),
      );
    });

    it('does not let a user list matches they are not part of', async () => {
      await seed('bidding');
      await assertFails(
        getDocs(query(collection(db(BOB), 'matches'), where('memberIds', 'array-contains', ALICE))),
      );
    });

    describe('listing the matches in progress', () => {
      const inProgress = ['awaiting', 'bidding', 'playing', 'scoring'];
      const listing = (user: string | undefined, statuses: string[]) =>
        getDocs(query(collection(db(user), 'matches'), where('status', 'in', statuses)));

      it('lets a user who is not in them follow them', async () => {
        await seed('bidding');
        await assertSucceeds(listing(BOB, inProgress));
      });

      it('does not let a signed-out visitor list them', async () => {
        await seed('bidding');
        await assertFails(listing(undefined, inProgress));
      });

      it.each(['players joining', 'closed'])(
        'does not let a user list the ones that are %s',
        async (status) => {
          await seed(status);
          await assertFails(listing(BOB, [status]));
          await assertFails(listing(BOB, [...inProgress, status]));
        },
      );
    });

    it('does not let anyone list every match', async () => {
      await seed('bidding');
      await assertFails(getDocs(collection(db(ALICE), 'matches')));
      await assertFails(getDocs(collection(db(), 'matches')));
    });
  });

  describe('create', () => {
    it('lets a signed-in user create a match they own', async () => {
      await assertSucceeds(setDoc(doc(db(OWNER), 'matches/new'), newMatch()));
    });

    it('lets the creator join as a player right away', async () => {
      await assertSucceeds(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          players: { [OWNER]: { ...userPlayer(OWNER, 1), joinedAt: serverTimestamp() } },
          activePlayerIds: [OWNER],
          lastSeat: 1,
        }),
      );
    });

    it('does not let the creator join without counting themselves', async () => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          players: { [OWNER]: { ...userPlayer(OWNER, 1), joinedAt: serverTimestamp() } },
        }),
      );
    });

    it('does not let the creator count themselves twice', async () => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          players: { [OWNER]: { ...userPlayer(OWNER, 1), joinedAt: serverTimestamp() } },
          activePlayerIds: [OWNER, OWNER],
          lastSeat: 1,
        }),
      );
    });

    it('does not let a signed-out visitor create a match', async () => {
      await assertFails(setDoc(doc(db(), 'matches/new'), newMatch()));
    });

    it('does not let a user create a match owned by someone else', async () => {
      await assertFails(setDoc(doc(db(ALICE), 'matches/new'), newMatch()));
    });

    it('does not let the creator join as a guest', async () => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          players: {
            [OWNER]: {
              ...userPlayer(OWNER, 1),
              kind: 'guest',
              userId: null,
              joinedAt: serverTimestamp(),
            },
          },
          activePlayerIds: [OWNER],
          lastSeat: 1,
        }),
      );
    });

    it('does not let the creator backdate when they joined', async () => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          players: { [OWNER]: { ...userPlayer(OWNER, 1), joinedAt } },
          activePlayerIds: [OWNER],
          lastSeat: 1,
        }),
      );
    });

    it('does not let a match start past the joining status', async () => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), { ...newMatch(), status: 'bidding' }),
      );
    });

    it('does not let a match start with hands already played', async () => {
      await assertFails(setDoc(doc(db(OWNER), 'matches/new'), { ...newMatch(), handsPlayed: 3 }));
    });

    it.each([-20, 0, 20])('accepts %d points for a hit zero bid', async (zeroBidPoints) => {
      await assertSucceeds(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          settings: { ...settings, zeroBidScores: true, zeroBidPoints },
        }),
      );
    });

    it.each([-25, 25, 7, 2.5])('refuses %d points for a hit zero bid', async (zeroBidPoints) => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          settings: { ...settings, zeroBidPoints },
        }),
      );
    });

    it('refuses settings without the zero bid points', async () => {
      const { zeroBidPoints: _, ...withoutPoints } = settings;

      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), { ...newMatch(), settings: withoutPoints }),
      );
    });

    it('refuses a cards sequence, which matches no longer keep', async () => {
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/new'), {
          ...newMatch(),
          settings: { ...settings, cardsSequence: [1, 2, 3] },
        }),
      );
    });
  });

  describe('self join', () => {
    /**
     * Bob joining as written by the app: joined now, with 0 points unless
     * overridden.
     */
    function bobJoining(overrides: Record<string, unknown> = {}) {
      return {
        [`players.${BOB}`]: { ...userPlayer(BOB, 3), joinedAt: serverTimestamp(), ...overrides },
        memberIds: [OWNER, ALICE, BOB],
        activePlayerIds: [ALICE, 'g2', BOB],
        lastSeat: 3,
      };
    }

    /**
     * Bob's write to the match along with the code he typed, as the app sends
     * them. Without a code, only the write to the match.
     */
    function joinMatch(changes: Record<string, unknown>, code: null | string = CODE) {
      const store = db(BOB);
      const batch = writeBatch(store);

      batch.update(doc(store, 'matches/m1'), changes);

      if (code !== null) {
        batch.set(doc(store, `matches/m1/joins/${BOB}`), { code, joinedAt: serverTimestamp() });
      }

      return batch.commit();
    }

    beforeEach(async () => {
      await seed('players joining');
      await storeCode();
    });

    it('lets a user add themselves while players are joining', async () => {
      await assertSucceeds(joinMatch(bobJoining()));
    });

    it('does not let a user join without the code of the match', async () => {
      await assertFails(joinMatch(bobJoining(), null));
      await assertFails(joinMatch(bobJoining(), 'ABCDEF'));
    });

    it('does not let a user join a match that has no code yet', async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        await deleteDoc(doc(context.firestore(), 'matches/m1/private/code'));
      });
      await assertFails(joinMatch(bobJoining()));
    });

    it('does not let a user join with a code the match still keeps in public', async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        await deleteDoc(doc(context.firestore(), 'matches/m1/private/code'));
      });
      await updateMatch({ code: CODE });
      await assertFails(joinMatch(bobJoining()));
    });

    it('keeps the code a user joined with from everyone', async () => {
      await assertSucceeds(joinMatch(bobJoining()));
      await assertFails(getDoc(doc(db(ALICE), `matches/m1/joins/${BOB}`)));
      await assertFails(getDocs(collection(db(OWNER), 'matches/m1/joins')));
      await assertFails(
        setDoc(doc(db(ALICE), `matches/m1/joins/${BOB}`), {
          code: CODE,
          joinedAt: serverTimestamp(),
        }),
      );
    });

    it('does not let a user back in with the code from an earlier join', async () => {
      await assertSucceeds(joinMatch(bobJoining()));
      // The owner removed him before any hand was closed, so his record is gone.
      await seed('players joining');
      await assertFails(joinMatch(bobJoining(), null));
      await assertSucceeds(joinMatch(bobJoining()));
    });

    it('does not let a user join while a seat move is live', async () => {
      await updateMatch({
        seatMove: 'move-1',
        seatMoveBy: OWNER,
        seatMoveAt: liveMoveTime(),
      });
      await assertFails(joinMatch(bobJoining()));
    });

    it('lets a user join once a seat move reservation expired', async () => {
      await updateMatch({
        seatMove: 'move-1',
        seatMoveBy: OWNER,
        seatMoveAt: joinedAt,
      });
      await assertSucceeds(joinMatch(bobJoining()));
    });

    describe('once a hand was played', () => {
      beforeEach(async () => {
        await updateMatch({ handsPlayed: 1 });
      });

      it('lets a late joiner join at 0 points, marked as a late joiner', async () => {
        await assertSucceeds(joinMatch(bobJoining({ lateJoiner: true })));
      });

      it('does not let a late joiner join unmarked', async () => {
        await assertFails(joinMatch(bobJoining()));
      });

      it('does not let a late joiner pick their own starting score', async () => {
        await assertFails(joinMatch(bobJoining({ lateJoiner: true, startingScore: -10 })));
      });
    });

    it('still lets the previous app, which writes no late joiner mark, add a player', async () => {
      const { lateJoiner: _, ...unmarked } = userPlayer(BOB, 3);

      await assertSucceeds(
        joinMatch({
          ...bobJoining(),
          [`players.${BOB}`]: { ...unmarked, joinedAt: serverTimestamp() },
        }),
      );
    });

    describe('from the previous app, once a hand was played', () => {
      // The previous app writes no late joiner mark and gives a late joiner the
      // match's former late join setting.
      function unmarked(player: Record<string, unknown>): Record<string, unknown> {
        const copy = { ...player };

        delete copy.lateJoiner;

        return copy;
      }

      beforeEach(async () => {
        await updateMatch({ 'handsPlayed': 1, 'settings.lateJoinStartingScore': -10 });
      });

      it('lets a user join with the former late join score', async () => {
        await assertSucceeds(
          joinMatch({
            ...bobJoining(),
            [`players.${BOB}`]: {
              ...unmarked(userPlayer(BOB, 3)),
              startingScore: -10,
              joinedAt: serverTimestamp(),
            },
          }),
        );
      });

      it('lets the owner add a guest with the former late join score', async () => {
        await assertSucceeds(
          updateDoc(doc(db(OWNER), 'matches/m1'), {
            'players.g3': { ...unmarked(guestPlayer(3)), startingScore: -10 },
            'activePlayerIds': [ALICE, 'g2', 'g3'],
            'lastSeat': 3,
          }),
        );
      });

      it('does not let an unmarked late joiner pick another score', async () => {
        await assertFails(
          joinMatch({
            ...bobJoining(),
            [`players.${BOB}`]: { ...unmarked(userPlayer(BOB, 3)), joinedAt: serverTimestamp() },
          }),
        );
      });
    });

    it('does not let an early joiner join marked as a late joiner', async () => {
      await assertFails(joinMatch(bobJoining({ lateJoiner: true })));
    });

    it('still accepts a match stored with the former late join setting', async () => {
      await updateMatch({ 'settings.lateJoinStartingScore': -10 });
      await assertSucceeds(joinMatch(bobJoining()));
    });

    it('does not let a user take a seat already in use', async () => {
      await assertFails(joinMatch({ ...bobJoining({ seat: 1 }), lastSeat: 1 }));
    });

    it('does not let a user join without counting themselves', async () => {
      await assertFails(joinMatch({ ...bobJoining(), activePlayerIds: [ALICE, 'g2'] }));
    });

    it('does not let a user take more than one place at the table', async () => {
      await assertFails(
        joinMatch({
          ...bobJoining(),
          activePlayerIds: [ALICE, 'g2', BOB, BOB],
        }),
      );
    });

    /**
     * Bob joining a table of `records` guests, of whom `active` are at the
     * table.
     */
    async function bobJoiningTable(records: number, active: number) {
      const table = await seatGuests(records, active);

      return joinMatch({
        [`players.${BOB}`]: { ...userPlayer(BOB, records + 1), joinedAt: serverTimestamp() },
        memberIds: [OWNER, ALICE, BOB],
        activePlayerIds: [...table, BOB],
        lastSeat: records + 1,
      });
    }

    it('does not let a user join a table of 20 players', async () => {
      await assertFails(bobJoiningTable(20, 20));
    });

    it('lets a user join when players who left free up room', async () => {
      await assertSucceeds(bobJoiningTable(25, 19));
    });

    it('stays within what the rules may evaluate in the join that costs the most', async () => {
      const table = await seatGuests(25, 19);

      await updateMatch({
        handsPlayed: 3,
        seatMove: 'move-1',
        seatMoveBy: OWNER,
        seatMoveAt: joinedAt,
      });
      await assertSucceeds(
        joinMatch({
          [`players.${BOB}`]: {
            ...userPlayer(BOB, 26),
            joinedAt: serverTimestamp(),
            lateJoiner: true,
            photoURL: `${AVATAR}/thumbs/svg?seed=bob123`,
          },
          memberIds: [OWNER, ALICE, BOB],
          activePlayerIds: [...table, BOB],
          lastSeat: 26,
        }),
      );
    });

    describe('coming back after being removed', () => {
      beforeEach(async () => {
        await updateMatch({
          [`players.${BOB}`]: userPlayer(BOB, 3),
          memberIds: [OWNER, ALICE, BOB],
          activePlayerIds: [ALICE, 'g2'],
          lastSeat: 3,
          currentHandId: null,
        });
      });

      const comeBack = (userId = BOB) =>
        updateDoc(doc(db(userId), 'matches/m1'), { activePlayerIds: [ALICE, 'g2', BOB] });

      it('lets a removed user come back on their own while players are joining', async () => {
        await assertSucceeds(comeBack());
      });

      it('does not let a removed user come back once the match is under way', async () => {
        await updateMatch({ status: 'awaiting' });
        await assertFails(comeBack());
      });

      it('does not let another player bring them back', async () => {
        await assertFails(comeBack(ALICE));
      });

      it('does not let a returning user change anything else', async () => {
        await assertFails(
          joinMatch({
            activePlayerIds: [ALICE, 'g2', BOB],
            [`players.${BOB}.startingScore`]: 50,
          }),
        );
      });

      it('does not let a returning user bring someone else back with them', async () => {
        await updateMatch({ activePlayerIds: [ALICE] });
        await assertFails(joinMatch({ activePlayerIds: [ALICE, 'g2', BOB] }));
      });

      it('does not let a removed user come back while a hand is dealt', async () => {
        await updateMatch({ currentHandId: 'h0' });
        await assertFails(comeBack());
      });

      it('does not let a removed user come back while a seat move is live', async () => {
        await updateMatch({
          seatMove: 'move-1',
          seatMoveBy: OWNER,
          seatMoveAt: liveMoveTime(),
        });
        await assertFails(comeBack());
      });

      it('lets a removed user come back once a seat move reservation expired', async () => {
        await updateMatch({
          seatMove: 'move-1',
          seatMoveBy: OWNER,
          seatMoveAt: joinedAt,
        });
        await assertSucceeds(comeBack());
      });

      it('does not let a returning user take more than one place at the table', async () => {
        await assertFails(joinMatch({ activePlayerIds: [ALICE, 'g2', BOB, BOB] }));
        await assertFails(joinMatch({ activePlayerIds: [ALICE, ALICE, 'g2', BOB] }));
      });

      it('does not let a returning user keep a repeated id in the table list', async () => {
        await updateMatch({ activePlayerIds: [ALICE, 'g2', 'g2'] });
        await assertFails(joinMatch({ activePlayerIds: [ALICE, 'g2', 'g2', BOB] }));
      });

      it('does not let a user come back to a table of 20 players', async () => {
        const table = await seatGuests(20, 20);

        await updateMatch({ [`players.${BOB}`]: userPlayer(BOB, 21), lastSeat: 21 });
        await assertFails(joinMatch({ activePlayerIds: [...table, BOB] }));
      });
    });

    it('does not accept a photo that is not served over https', async () => {
      await assertFails(joinMatch(bobJoining({ photoURL: 'http://tracker.example/pixel.png' })));
    });

    it('accepts a Google profile photo', async () => {
      await assertSucceeds(
        joinMatch(bobJoining({ photoURL: 'https://lh3.googleusercontent.com/a/bob=s96-c' })),
      );
    });

    it('accepts a generated avatar', async () => {
      await assertSucceeds(joinMatch(bobJoining({ photoURL: `${AVATAR}/thumbs/svg?seed=bob123` })));
    });

    it('does not accept a generated avatar in a style the app does not offer', async () => {
      await assertFails(joinMatch(bobJoining({ photoURL: `${AVATAR}/avataaars/svg?seed=bob123` })));
    });

    it('does not accept a generated avatar with other options', async () => {
      await assertFails(
        joinMatch(bobJoining({ photoURL: `${AVATAR}/thumbs/svg?seed=bob&backgroundColor=000` })),
      );
    });

    it('does not accept a photo from any other host', async () => {
      await assertFails(
        joinMatch(
          bobJoining({ photoURL: 'https://tracker.example/pixel.png?u=googleusercontent.com' }),
        ),
      );
    });

    it('does not accept a name longer than 40 characters', async () => {
      await assertFails(joinMatch(bobJoining({ name: 'B'.repeat(41) })));
    });

    it('does not let a user choose their own starting score', async () => {
      await assertFails(joinMatch(bobJoining({ startingScore: 1000000 })));
    });

    it('does not let a user join as a guest', async () => {
      await assertFails(joinMatch(bobJoining({ kind: 'guest', userId: null })));
    });

    it('does not let a user backdate when they joined', async () => {
      await assertFails(joinMatch(bobJoining({ joinedAt })));
    });

    it('does not let a user add someone else', async () => {
      await assertFails(
        joinMatch({
          'players.carol': userPlayer('carol', 3),
          'memberIds': [OWNER, ALICE, 'carol'],
        }),
      );
    });

    it('does not let a user change other players while joining', async () => {
      await assertFails(
        joinMatch({
          [`players.${BOB}`]: userPlayer(BOB, 3),
          'players.g2.name': 'Hacked',
          'memberIds': [OWNER, ALICE, BOB],
        }),
      );
    });

    it('does not let a user join after the match started', async () => {
      await seed('awaiting');
      await assertFails(joinMatch(bobJoining()));
    });
  });

  describe('owner actions', () => {
    beforeEach(async () => {
      await seed('awaiting');
    });

    it('lets the owner change the status', async () => {
      await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'bidding' }));
    });

    it('does not let a player change the status, even by calling the database directly', async () => {
      await assertFails(updateDoc(doc(db(ALICE), 'matches/m1'), { status: 'closed' }));
    });

    describe('settings', () => {
      const changed = { 'settings.bidSumRule': 'mustEqual' };

      it('lets the owner change them before the first deal', async () => {
        await updateMatch({ currentHandId: null, handsPlayed: 0 });

        await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), changed));
      });

      it('does not let the owner change them while the first hand is in progress', async () => {
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), changed));
      });

      it('does not let the owner change them once a hand was played', async () => {
        await updateMatch({ currentHandId: null, handsPlayed: 1 });

        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), changed));
      });

      it('still lets the owner rename the match once a hand was played', async () => {
        await updateMatch({ currentHandId: null, handsPlayed: 1 });

        await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), { name: 'Réveillon' }));
      });
    });

    it('lets the owner add a guest', async () => {
      await assertSucceeds(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g3': guestPlayer(3),
          'activePlayerIds': [ALICE, 'g2', 'g3'],
          'lastSeat': 3,
        }),
      );
    });

    it('does not let the owner add a 21st player', async () => {
      const table = await seatGuests(20, 20);

      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g21': guestPlayer(21),
          'activePlayerIds': [...table, 'g21'],
          'lastSeat': 21,
        }),
      );
    });

    it('does not let the owner bring back a player to a table of 20', async () => {
      const table = await seatGuests(21, 20);

      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), { activePlayerIds: [...table, 'g1'] }),
      );
    });

    it('lets the owner bring back a player when the table has room', async () => {
      await updateMatch({ status: 'players joining', currentHandId: null });

      const table = await seatGuests(21, 19);

      await assertSucceeds(
        updateDoc(doc(db(OWNER), 'matches/m1'), { activePlayerIds: [...table, 'g1'] }),
      );
    });

    describe('the table', () => {
      beforeEach(async () => {
        await updateMatch({ currentHandId: null });
      });

      function setTable(activePlayerIds: string[]) {
        return updateDoc(doc(db(OWNER), 'matches/m1'), { activePlayerIds });
      }

      it('lets the owner take a player off the table between hands', async () => {
        await assertSucceeds(setTable([ALICE]));
      });

      it('does not let the owner take a player off the table while a hand is dealt', async () => {
        await updateMatch({ currentHandId: 'h0' });
        await assertFails(setTable([ALICE]));
      });

      it('does not let the owner bring a player back once the match is under way', async () => {
        await updateMatch({ activePlayerIds: [ALICE] });
        await assertFails(setTable([ALICE, 'g2']));
      });

      it('lets the owner bring a player back while players are joining', async () => {
        await updateMatch({ activePlayerIds: [ALICE], status: 'players joining' });
        await assertSucceeds(setTable([ALICE, 'g2']));
      });

      it('does not let the owner bring a player back while a hand is dealt', async () => {
        await updateMatch({
          activePlayerIds: [ALICE],
          status: 'players joining',
          currentHandId: 'h0',
        });
        await assertFails(setTable([ALICE, 'g2']));
      });

      it('does not let the owner list a player twice at the table', async () => {
        await assertFails(setTable([ALICE, 'g2', 'g2']));
      });

      it('still lets the owner add a new guest once the match is under way', async () => {
        await assertSucceeds(
          updateDoc(doc(db(OWNER), 'matches/m1'), {
            'players.g3': guestPlayer(3),
            'activePlayerIds': [ALICE, 'g2', 'g3'],
            'lastSeat': 3,
          }),
        );
      });
    });

    describe('player records', () => {
      function editPlayers(changes: Record<string, unknown>) {
        return updateDoc(doc(db(OWNER), 'matches/m1'), changes);
      }

      it('lets the owner delete the record of a player taken off before any hand was closed', async () => {
        await updateMatch({ currentHandId: null, handsPlayed: 0 });
        await assertSucceeds(
          editPlayers({ 'players.g2': deleteField(), 'activePlayerIds': [ALICE] }),
        );
      });

      it('keeps the record of a player taken off once a hand was closed', async () => {
        await updateMatch({ currentHandId: null, handsPlayed: 1 });
        await assertFails(editPlayers({ 'players.g2': deleteField(), 'activePlayerIds': [ALICE] }));
        await assertSucceeds(editPlayers({ activePlayerIds: [ALICE] }));
      });

      it('does not let the owner delete the record of a player who left', async () => {
        await updateMatch({ activePlayerIds: [ALICE] });
        await assertFails(editPlayers({ 'players.g2': deleteField() }));
      });

      it('still lets the owner edit a match stored with a repeated id', async () => {
        await updateMatch({ activePlayerIds: [ALICE, 'g2', 'g2'] });
        await assertSucceeds(editPlayers({ [`players.${ALICE}.name`]: 'Alice B.' }));
      });

      it('does not let the owner change the starting score of a player who started the match', async () => {
        await assertFails(editPlayers({ 'players.g2.startingScore': 999 }));
      });

      describe('of a late joiner', () => {
        beforeEach(async () => {
          await updateMatch({ 'players.g2.lateJoiner': true });
        });

        it('lets the owner set their starting score', async () => {
          await assertSucceeds(editPlayers({ 'players.g2.startingScore': -15 }));
        });

        it('does not accept a fractional starting score', async () => {
          await assertFails(editPlayers({ 'players.g2.startingScore': 2.5 }));
        });

        it('does not let the owner unmark them', async () => {
          await assertFails(
            editPlayers({ 'players.g2.startingScore': 10, 'players.g2.lateJoiner': false }),
          );
        });
      });

      it('treats a record stored without the late joiner mark as an early joiner', async () => {
        await updateMatch({ 'players.g2.lateJoiner': deleteField() });
        await assertSucceeds(editPlayers({ 'players.g2.name': 'Gil' }));
        await assertFails(editPlayers({ 'players.g2.startingScore': 10 }));
      });

      it('does not let the owner mark a player as a late joiner', async () => {
        await assertFails(editPlayers({ 'players.g2.lateJoiner': true }));
      });

      describe('avatars', () => {
        const PHOTO = `${AVATAR}/lorelei/svg?seed=abc`;

        it('lets the owner give a guest a generated avatar and take it back', async () => {
          await assertSucceeds(editPlayers({ 'players.g2.photoURL': PHOTO }));
          await assertSucceeds(editPlayers({ 'players.g2.photoURL': null }));
        });

        it('lets the owner change the avatar of the last guest of a full table', async () => {
          await seatGuests(20, 20);
          await assertSucceeds(editPlayers({ 'players.g20.photoURL': PHOTO }));
        });

        it('does not accept any other photo for a guest', async () => {
          await assertFails(
            editPlayers({ 'players.g2.photoURL': 'https://tracker.example/a.png' }),
          );
          await assertFails(
            editPlayers({ 'players.g2.photoURL': 'https://lh3.googleusercontent.com/a/bob' }),
          );
          await assertFails(editPlayers({ 'players.g2.photoURL': 1 }));
        });

        it('does not let the owner change the photo of a user player', async () => {
          await assertFails(editPlayers({ [`players.${ALICE}.photoURL`]: PHOTO }));
        });

        it('does not let anyone but the owner change it', async () => {
          await assertFails(
            updateDoc(doc(db(ALICE), 'matches/m1'), { 'players.g2.photoURL': PHOTO }),
          );
        });

        it('does not let the owner change it once the match is closed', async () => {
          await updateMatch({ status: 'closed', currentHandId: null });
          await assertFails(editPlayers({ 'players.g2.photoURL': PHOTO }));
        });
      });

      it('lets the owner rename a player and swap two seats', async () => {
        await assertSucceeds(
          editPlayers({
            'players.g2.name': 'Gil',
            'players.g2.seat': 1,
            [`players.${ALICE}.seat`]: 2,
          }),
        );
      });

      it('lets the owner swap the last two seats of a full table', async () => {
        await seatGuests(20, 20);
        await assertSucceeds(editPlayers({ 'players.g19.seat': 20, 'players.g20.seat': 19 }));
      });

      it('does not let the owner change three records at once', async () => {
        await seatGuests(3, 3);
        await assertFails(
          editPlayers({
            'players.g1.name': 'Gil',
            'players.g2.seat': 1,
            'players.g3.seat': 2,
          }),
        );
      });

      describe('when only seats change', () => {
        it('lets the owner move a player across several seats at once', async () => {
          await seatGuests(3, 3);
          await assertSucceeds(
            editPlayers({ 'players.g1.seat': 3, 'players.g2.seat': 1, 'players.g3.seat': 2 }),
          );
        });

        it('lets the owner move a player ten seats on a full table, as one hop', async () => {
          const table = await seatGuests(20, 20);
          // The last player moves nine seats up: they and the nine before them.
          const moved = table.slice(10);
          const seats = Object.fromEntries(
            moved.map((id, index) => [
              `players.${id}.seat`,
              index === moved.length - 1 ? 11 : index + 12,
            ]),
          );

          await assertSucceeds(editPlayers(seats));
        });

        it('does not let the owner change anything else with the seats', async () => {
          await seatGuests(3, 3);
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'players.g3.joinedAt': new Date(0),
            }),
          );
        });

        it('does not let the owner give a seat below 1', async () => {
          await seatGuests(3, 3);
          await assertFails(
            editPlayers({ 'players.g1.seat': 0, 'players.g2.seat': 1, 'players.g3.seat': 2 }),
          );
        });

        it('does not let the owner move a player who left', async () => {
          await seatGuests(4, 3);
          await assertFails(
            editPlayers({ 'players.g1.seat': 4, 'players.g2.seat': 1, 'players.g3.seat': 2 }),
          );
        });

        it('does not let another member move players', async () => {
          await seatGuests(3, 3);
          await assertFails(
            updateDoc(doc(db(BOB), 'matches/m1'), {
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
            }),
          );
        });

        it('does not let the owner move players in a closed match', async () => {
          await seatGuests(3, 3);
          await updateMatch({ status: 'closed' });
          await assertFails(
            editPlayers({ 'players.g1.seat': 3, 'players.g2.seat': 1, 'players.g3.seat': 2 }),
          );
        });

        it('lets the owner hold a reservation across hops and release it', async () => {
          await seatGuests(3, 3);

          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-1',
              'seatMoveBy': OWNER,
              'seatMoveAt': serverTimestamp(),
            }),
          );
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 1,
              'players.g2.seat': 3,
              'players.g3.seat': 2,
              'seatMoveAt': serverTimestamp(),
            }),
          );
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 2,
              'players.g2.seat': 1,
              'players.g3.seat': 3,
              'seatMove': null,
              'seatMoveAt': serverTimestamp(),
              'seatMoveBy': null,
            }),
          );
        });

        it('lets the owner renew a reservation on a hop that changes many seats', async () => {
          await seatGuests(3, 3);
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-1',
              'seatMoveBy': OWNER,
              'seatMoveAt': serverTimestamp(),
            }),
          );
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 1,
              'players.g2.seat': 2,
              'players.g3.seat': 3,
              'seatMoveAt': serverTimestamp(),
            }),
          );
        });

        it('lets the owner clear an expired reservation while swapping two seats', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: 'other-holder',
            seatMoveAt: joinedAt,
          });
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 2,
              'players.g2.seat': 1,
              'seatMove': null,
              'seatMoveAt': null,
              'seatMoveBy': null,
            }),
          );
        });

        it('lets the holder clear a live reservation while swapping two seats', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 2,
              'players.g2.seat': 1,
              'seatMove': null,
              'seatMoveAt': serverTimestamp(),
              'seatMoveBy': null,
            }),
          );
        });

        it('does not let the owner clear a live reservation while swapping two seats', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 2,
              'players.g2.seat': 1,
              'seatMove': null,
              'seatMoveAt': null,
              'seatMoveBy': null,
            }),
          );
        });

        it('does not let a non-holder clear a live reservation while swapping two seats', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: 'other-holder',
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 2,
              'players.g2.seat': 1,
              'seatMove': null,
              'seatMoveAt': serverTimestamp(),
              'seatMoveBy': null,
            }),
          );
        });

        it('does not let the owner change reservation fields without a reservation', async () => {
          await seatGuests(3, 3);
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMoveBy': 'other-holder',
            }),
          );
        });

        it('lets the owner release a reservation on its own', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertSucceeds(
            updateDoc(doc(db(OWNER), 'matches/m1'), {
              seatMove: null,
              seatMoveAt: serverTimestamp(),
              seatMoveBy: null,
            }),
          );
        });

        it('does not let a non-holder clear a live reservation', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-3',
            seatMoveBy: 'other-holder',
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': null,
              'seatMoveAt': serverTimestamp(),
              'seatMoveBy': null,
            }),
          );
        });

        it('does not let a non-holder renew a live reservation', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-3',
            seatMoveBy: 'other-holder',
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMoveAt': serverTimestamp(),
            }),
          );
        });

        it('lets the owner change the match while a reservation is held', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), { name: 'Outro nome' }));
        });

        it('lets the owner rename a player while a reservation is held', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertSucceeds(editPlayers({ 'players.g2.name': 'Gil' }));
        });

        it('does not let a legacy seat move run while a reservation is live', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
            }),
          );
        });

        it('does not let a legacy two-seat swap run while a reservation is live', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(editPlayers({ 'players.g1.seat': 2, 'players.g2.seat': 1 }));
        });

        it('does not let the owner add or remove players while a reservation is live', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            currentHandId: null,
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            updateDoc(doc(db(OWNER), 'matches/m1'), {
              'players.g4': guestPlayer(4),
              'activePlayerIds': ['g1', 'g2', 'g3', 'g4'],
              'lastSeat': 4,
            }),
          );
          await assertFails(
            updateDoc(doc(db(OWNER), 'matches/m1'), { activePlayerIds: ['g1', 'g2'] }),
          );
        });

        it('lets the owner change the roster after a reservation expired', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            currentHandId: null,
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: joinedAt,
          });
          await assertSucceeds(
            updateDoc(doc(db(OWNER), 'matches/m1'), { activePlayerIds: ['g1', 'g2'] }),
          );
        });

        it('does not let the owner take over a live reservation', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-2',
              'seatMoveBy': OWNER,
              'seatMoveAt': serverTimestamp(),
            }),
          );
        });

        it('lets the owner take over an abandoned reservation', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-3',
            seatMoveBy: 'other-holder',
            seatMoveAt: joinedAt,
          });
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-2',
              'seatMoveBy': OWNER,
              'seatMoveAt': serverTimestamp(),
            }),
          );
        });

        it('lets the owner move seats and clear an abandoned reservation', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-3',
            seatMoveBy: 'other-holder',
            seatMoveAt: joinedAt,
          });
          await assertSucceeds(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': null,
              'seatMoveAt': null,
              'seatMoveBy': null,
            }),
          );
        });

        it('does not let the owner start a reservation without the server time', async () => {
          await seatGuests(3, 3);
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-1',
              'seatMoveBy': OWNER,
              'seatMoveAt': joinedAt,
            }),
          );
        });

        it('does not let the owner start a reservation for another holder', async () => {
          await seatGuests(3, 3);
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-3',
              'seatMoveBy': 'other-holder',
              'seatMoveAt': serverTimestamp(),
            }),
          );
        });

        it('does not let the owner clear a reservation without its timestamp', async () => {
          await seatGuests(3, 3);
          await updateMatch({
            seatMove: 'move-1',
            seatMoveBy: OWNER,
            seatMoveAt: liveMoveTime(),
          });
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': null,
              'seatMoveBy': null,
            }),
          );
        });

        it('does not let the owner store a malformed reservation', async () => {
          await seatGuests(3, 3);
          await assertFails(
            editPlayers({
              'players.g1.seat': 3,
              'players.g2.seat': 1,
              'players.g3.seat': 2,
              'seatMove': 'move-1',
              'seatMoveBy': OWNER,
              'seatMoveAt': 'now',
            }),
          );
        });
      });

      it('does not let the owner turn a guest into a user', async () => {
        await assertFails(editPlayers({ 'players.g2.kind': 'user', 'players.g2.userId': BOB }));
      });

      it('does not let the owner change the account of a user player', async () => {
        await assertFails(editPlayers({ [`players.${ALICE}.userId`]: BOB }));
      });

      it('does not let the owner change when a player joined', async () => {
        await assertFails(editPlayers({ 'players.g2.joinedAt': new Date(0) }));
      });

      it('does not let the owner edit a player who left', async () => {
        await updateMatch({ activePlayerIds: [ALICE] });
        await assertFails(editPlayers({ 'players.g2.name': 'Gil' }));
      });
    });

    it('does not let the owner seat someone who has no player record', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), { activePlayerIds: [ALICE, 'g2', BOB] }),
      );
    });

    it('does not let the owner add a player without counting them', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g3': guestPlayer(3),
          'lastSeat': 3,
        }),
      );
    });

    it('does not let the owner add a guest with a fractional starting score', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g3': { ...guestPlayer(3), startingScore: 2.5 },
          'activePlayerIds': [ALICE, 'g2', 'g3'],
          'lastSeat': 3,
        }),
      );
    });

    it('does not let the owner add two players in one write', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g3': guestPlayer(3),
          'players.g4': guestPlayer(4),
          'activePlayerIds': [ALICE, 'g2', 'g3', 'g4'],
          'lastSeat': 4,
        }),
      );
    });

    it('does not let the owner count a hand without closing it', async () => {
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { handsPlayed: 1 }));
    });

    it('does not let the owner add a guest with a starting score of their own', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g3': { ...guestPlayer(3), startingScore: 50 },
          'activePlayerIds': [ALICE, 'g2', 'g3'],
          'lastSeat': 3,
        }),
      );
    });

    it('adds a guest after the first hand at 0 points, marked as a late joiner', async () => {
      await updateMatch({ handsPlayed: 1 });

      const addGuest = (guest: Record<string, unknown>) =>
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g3': guest,
          'activePlayerIds': [ALICE, 'g2', 'g3'],
          'lastSeat': 3,
        });

      await assertFails(addGuest({ ...guestPlayer(3), lateJoiner: true, startingScore: -20 }));
      await assertFails(addGuest(guestPlayer(3)));
      await assertSucceeds(addGuest({ ...guestPlayer(3), lateJoiner: true }));
    });

    it("does not let the owner put the match in another account's list", async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          [`players.${BOB}`]: guestPlayer(3),
          activePlayerIds: [ALICE, 'g2', BOB],
          lastSeat: 3,
          memberIds: [OWNER, ALICE, BOB],
        }),
      );
    });

    it('does not let the owner add a player with an account', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          [`players.${BOB}`]: userPlayer(BOB, 3),
          activePlayerIds: [ALICE, 'g2', BOB],
          lastSeat: 3,
        }),
      );
    });

    it('does not let the owner lower the count of played hands', async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        await updateDoc(doc(context.firestore(), 'matches/m1'), { handsPlayed: 2 });
      });
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { handsPlayed: 1 }));
    });

    it('does not let the owner rewrite who created the match', async () => {
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { createdBy: ALICE }));
    });

    it('does not accept an unknown status', async () => {
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'paused' }));
    });

    it('does not let the owner hand the match to a member directly', async () => {
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { owner: ALICE }));
    });

    it('does not count players who left toward the table limit', async () => {
      const table = await seatGuests(45, 5);

      await assertSucceeds(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          'players.g46': guestPlayer(46),
          'activePlayerIds': [...table, 'g46'],
          'lastSeat': 46,
        }),
      );
    });

    it('does not let the owner point the match at another hand while one is open', async () => {
      await seed('bidding');
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { currentHandId: 'h1' }));
    });

    it('does not let the owner leave an open hand behind', async () => {
      await seed('bidding');
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'awaiting', currentHandId: null }),
      );
    });

    it('does not let the owner point the match at a hand that does not exist', async () => {
      await updateMatch({ currentHandId: null });
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { currentHandId: 'h9' }));
    });

    it('does not let the owner add a stranger to the members', async () => {
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1'), { memberIds: [OWNER, ALICE, BOB] }),
      );
    });
  });

  describe('when the match is closed', () => {
    beforeEach(async () => {
      await seed('closed');
    });

    it('does not let the owner change it anymore', async () => {
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'awaiting' }));
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1/hands/h0'), { 'entries.g2.bid': 1 }));
    });

    describe('reopening it', () => {
      const reopening = { status: 'players joining', currentHandId: null };
      const reopen = (user: string, changes: Record<string, unknown> = {}) => {
        const userDb = db(user);
        const batch = writeBatch(userDb);

        batch.delete(doc(userDb, 'matches/m1/hands/h0'));
        batch.update(doc(userDb, 'matches/m1'), { ...reopening, ...changes });

        return batch.commit();
      };

      it('lets the owner do it before any hand is closed, discarding the open one', async () => {
        await assertSucceeds(reopen(OWNER));
      });

      it('lets the owner do it when no hand was dealt', async () => {
        await updateMatch({ currentHandId: null });
        await assertSucceeds(
          updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'players joining' }),
        );
      });

      it('does not let anyone else do it', async () => {
        await assertFails(reopen(ALICE));
      });

      it('does not let the owner do it once a hand was closed', async () => {
        await updateMatch({ currentHandId: null, handsPlayed: 1 });
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'players joining' }));
      });

      it('does not let the owner keep the open hand', async () => {
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { status: 'players joining' }));
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), reopening));
      });

      it('does not let the owner go to another status or change anything else', async () => {
        await assertFails(reopen(OWNER, { status: 'awaiting' }));
        await assertFails(reopen(OWNER, { name: 'Outro' }));
      });

      it('does not let the owner discard the hand and leave the match closed', async () => {
        await assertFails(reopen(OWNER, { status: 'closed' }));
      });
    });

    it('still lets the owner offer the match to someone', async () => {
      await assertSucceeds(
        updateDoc(doc(db(OWNER), 'matches/m1'), {
          offerId: 'offer-1',
          offeredAt: serverTimestamp(),
          offeredTo: ALICE,
          offeredToName: 'Alice',
        }),
      );
    });

    it('lets the user it is offered to take it', async () => {
      await updateMatch({
        offerId: 'offer-1',
        offeredAt: joinedAt,
        offeredTo: BOB,
        offeredToName: 'Bob',
      });
      await assertSucceeds(
        updateDoc(doc(db(BOB), 'matches/m1'), {
          owner: BOB,
          memberIds: [ALICE, BOB],
          offerId: null,
          offeredAt: null,
          offeredTo: null,
          offeredToName: null,
        }),
      );
    });
  });

  describe('deleting a match', () => {
    /**
     * Deletes `m1` with its codes, as the app does, and what else is in `also`.
     */
    const deleteMatch = (user: string, also: string[] = []) => {
      const userDb = db(user);
      const batch = writeBatch(userDb);

      ['matches/m1', 'matches/m1/private/code', `matchCodes/${CODE}`, ...also].forEach((path) =>
        batch.delete(doc(userDb, path)),
      );

      return batch.commit();
    };

    /**
     * Seeds `m1` closed after `count` hands, and returns their paths.
     */
    const seedHands = async (count: number): Promise<string[]> => {
      const paths = Array.from({ length: count }, (_, index) => `matches/m1/hands/h${index}`);

      await env.withSecurityRulesDisabled(async (context) => {
        const batch = writeBatch(context.firestore());

        paths.forEach((path, index) =>
          batch.set(doc(context.firestore(), path), { index, closedAt: joinedAt }),
        );
        await batch.commit();
      });

      return paths;
    };

    /**
     * Stores the join records of `users` in `m1`, and returns their paths.
     */
    const storeJoins = async (users: string[]): Promise<string[]> => {
      const paths = users.map((user) => `matches/m1/joins/${user}`);

      await env.withSecurityRulesDisabled(async (context) => {
        const batch = writeBatch(context.firestore());

        paths.forEach((path) =>
          batch.set(doc(context.firestore(), path), { code: CODE, joinedAt }),
        );
        await batch.commit();
      });

      return paths;
    };

    beforeEach(async () => {
      await seed('closed', { closedAt: joinedAt });
      await updateMatch({ currentHandId: null, handsPlayed: 1 });
      await storeCode();
      await storeJoins([ALICE]);
    });

    it('lets the owner delete a closed match with everything in it', async () => {
      await assertSucceeds(
        deleteMatch(OWNER, ['matches/m1/hands/h0', `matches/m1/joins/${ALICE}`]),
      );
    });

    it('deletes a long match in one write', async () => {
      const joins = await storeJoins(Array.from({ length: 21 }, (_, index) => `u${index}`));

      await assertSucceeds(deleteMatch(OWNER, [...joins, ...(await seedHands(200))]));
    });

    it('lets the owner delete a closed match that never had a code', async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        await deleteDoc(doc(context.firestore(), 'matches/m1/private/code'));
        await deleteDoc(doc(context.firestore(), `matchCodes/${CODE}`));
      });

      await assertSucceeds(deleteDoc(doc(db(OWNER), 'matches/m1')));
    });

    it('takes the code a match still keeps in public along with it', async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        await deleteDoc(doc(context.firestore(), 'matches/m1/private/code'));
      });
      await updateMatch({ code: CODE });

      await assertFails(deleteDoc(doc(db(OWNER), 'matches/m1')));

      const userDb = db(OWNER);
      const batch = writeBatch(userDb);

      batch.delete(doc(userDb, 'matches/m1'));
      batch.delete(doc(userDb, `matchCodes/${CODE}`));
      await assertSucceeds(batch.commit());
    });

    it('stops anyone else, a player included', async () => {
      await assertFails(deleteMatch(ALICE));
      await assertFails(deleteMatch(BOB));
    });

    it.each(['players joining', 'awaiting', 'bidding', 'playing', 'scoring'])(
      'keeps a match that is %s',
      async (status) => {
        await updateMatch({ status });

        await assertFails(deleteMatch(OWNER));
      },
    );

    it('does not leave the code of the match behind', async () => {
      await assertFails(deleteDoc(doc(db(OWNER), 'matches/m1')));
    });

    it('keeps the hands and the codes of a match that stays', async () => {
      await assertFails(deleteDoc(doc(db(OWNER), 'matches/m1/hands/h0')));
      await assertFails(deleteDoc(doc(db(OWNER), `matches/m1/joins/${ALICE}`)));
      await assertFails(deleteDoc(doc(db(OWNER), 'matches/m1/private/code')));
      await assertFails(deleteDoc(doc(db(OWNER), `matchCodes/${CODE}`)));
    });

    it('stops anyone else from deleting the hands along with the match', async () => {
      await assertFails(deleteMatch(ALICE, ['matches/m1/hands/h0']));
    });
  });

  describe('own profile', () => {
    const PHOTO = `${AVATAR}/lorelei/svg?seed=abc`;

    async function saveProfile(name: string, photoURL: null | string) {
      await env.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), `users/${ALICE}`), {
          name,
          photoURL,
          updatedAt: joinedAt,
        });
      });
    }

    beforeEach(async () => {
      await seed('bidding');
      await saveProfile('Alice M.', PHOTO);
    });

    it('lets a user player change their own name and photo', async () => {
      await assertSucceeds(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
        }),
      );
    });

    it('lets a user player change their own record while a reservation is held', async () => {
      await updateMatch({
        seatMove: 'move-1',
        seatMoveBy: OWNER,
        seatMoveAt: liveMoveTime(),
      });
      await assertSucceeds(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
        }),
      );
    });

    it('lets a user player who left change their own record', async () => {
      await updateMatch({ activePlayerIds: ['g2'] });
      await assertSucceeds(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
        }),
      );
    });

    it('does not accept a name or photo other than the saved profile', async () => {
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Outra',
          [`players.${ALICE}.photoURL`]: PHOTO,
        }),
      );
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: null,
        }),
      );
    });

    it('does not let a user without a saved profile change their record', async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        await deleteDoc(doc(context.firestore(), `users/${ALICE}`));
      });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
        }),
      );
    });

    it('does not let a user player change anything else on their record', async () => {
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
          [`players.${ALICE}.startingScore`]: 50,
        }),
      );
    });

    it('does not let a user player change someone else', async () => {
      // Her own record already shows her profile, so only the other change counts.
      await updateMatch({
        [`players.${ALICE}.name`]: 'Alice M.',
        [`players.${ALICE}.photoURL`]: PHOTO,
      });
      await assertFails(updateDoc(doc(db(ALICE), 'matches/m1'), { 'players.g2.name': 'Zé' }));
    });

    it('does not let a user player change the match with it', async () => {
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
          name: 'Ano Novo',
        }),
      );
    });

    it('does not accept a photo from any other host', async () => {
      // Even one the stored profile holds, as written around the rules.
      await saveProfile('Alice M.', 'https://tracker.example/pixel.png');
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: 'https://tracker.example/pixel.png',
        }),
      );
    });

    it('does not let a user without a record add one this way', async () => {
      await assertFails(updateDoc(doc(db(BOB), 'matches/m1'), { [`players.${BOB}.name`]: 'Bob' }));
    });

    it('does not change a closed match', async () => {
      await updateMatch({ status: 'closed' });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1'), {
          [`players.${ALICE}.name`]: 'Alice M.',
          [`players.${ALICE}.photoURL`]: PHOTO,
        }),
      );
    });
  });

  describe('ownership offers', () => {
    beforeEach(async () => {
      await seed('awaiting');
    });

    function offerTo(userId: string, name = userId, offerId = `offer-${userId}`) {
      return { offerId, offeredAt: serverTimestamp(), offeredTo: userId, offeredToName: name };
    }

    /**
     * An offer as stored, for seeding with the rules off.
     */
    function storedOffer(userId: string, offerId = `offer-${userId}`) {
      return { ...offerTo(userId, userId, offerId), offeredAt: joinedAt };
    }

    const noOffer = { offerId: null, offeredAt: null, offeredTo: null, offeredToName: null };

    describe('making an offer', () => {
      it('lets the owner offer the match to a user', async () => {
        await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), offerTo(BOB)));
      });

      it('lets the owner replace the offer with another', async () => {
        await updateMatch(storedOffer(BOB));
        await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), offerTo(ALICE)));
      });

      it('lets the owner cancel the offer', async () => {
        await updateMatch(storedOffer(BOB));
        await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/m1'), noOffer));
      });

      it('does not let the owner offer the match to themselves', async () => {
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), offerTo(OWNER)));
      });

      it('does not accept an offer without a valid name', async () => {
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), offerTo(BOB, '')));
        await assertFails(
          updateDoc(doc(db(OWNER), 'matches/m1'), { ...offerTo(BOB), offeredToName: null }),
        );
      });

      it('does not accept an offer stamped with another time', async () => {
        await assertFails(
          updateDoc(doc(db(OWNER), 'matches/m1'), { ...offerTo(BOB), offeredAt: joinedAt }),
        );
      });

      it('does not accept an offer without its id', async () => {
        await assertFails(
          updateDoc(doc(db(OWNER), 'matches/m1'), { ...offerTo(BOB), offerId: null }),
        );
      });

      it('does not let the owner change anything else with the offer', async () => {
        await assertFails(
          updateDoc(doc(db(OWNER), 'matches/m1'), { ...offerTo(BOB), name: 'Ano novo' }),
        );
      });

      it('does not let anyone else make an offer', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'matches/m1'), offerTo(ALICE)));
        await assertFails(updateDoc(doc(db(BOB), 'matches/m1'), offerTo(BOB)));
      });

      it('does not let a match be created with an offer', async () => {
        await assertFails(
          setDoc(doc(db(OWNER), 'matches/new'), { ...newMatch(), ...offerTo(BOB) }),
        );
      });
    });

    describe('taking an offer', () => {
      beforeEach(async () => {
        await updateMatch(storedOffer(BOB));
      });

      it('lets the user take it, joining the members', async () => {
        await assertSucceeds(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [ALICE, BOB],
            ...noOffer,
          }),
        );
      });

      it('keeps a former owner who plays among the members', async () => {
        await updateMatch({ [`players.${OWNER}`]: userPlayer(OWNER, 3) });
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [ALICE, BOB],
            ...noOffer,
          }),
        );
        await assertSucceeds(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [OWNER, ALICE, BOB],
            ...noOffer,
          }),
        );
      });

      it('does not count a guest keyed by the former owner id as them playing', async () => {
        await updateMatch({ [`players.${OWNER}`]: { ...guestPlayer(3) } });
        await assertSucceeds(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [ALICE, BOB],
            ...noOffer,
          }),
        );
      });

      it('takes a former owner who does not play off the members', async () => {
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [OWNER, ALICE, BOB],
            ...noOffer,
          }),
        );
      });

      it('does not let the user drop or add other members', async () => {
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), { owner: BOB, memberIds: [BOB], ...noOffer }),
        );
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [ALICE, BOB, 'carol'],
            ...noOffer,
          }),
        );
      });

      it('does not let the user keep the offer open', async () => {
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), { owner: BOB, memberIds: [ALICE, BOB] }),
        );
      });

      it('does not let the user change anything else', async () => {
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [ALICE, BOB],
            ...noOffer,
            status: 'closed',
          }),
        );
      });

      it('does not let anyone else take it', async () => {
        await assertFails(
          updateDoc(doc(db(ALICE), 'matches/m1'), {
            owner: ALICE,
            memberIds: [ALICE],
            ...noOffer,
          }),
        );
      });

      it('does not let the user take a match that is not offered to them', async () => {
        await updateMatch(noOffer);
        await assertFails(
          updateDoc(doc(db(BOB), 'matches/m1'), {
            owner: BOB,
            memberIds: [ALICE, BOB],
            ...noOffer,
          }),
        );
      });

      it('lets the user decline it', async () => {
        await assertSucceeds(updateDoc(doc(db(BOB), 'matches/m1'), noOffer));
      });

      it('does not let anyone else decline it', async () => {
        await assertFails(updateDoc(doc(db(ALICE), 'matches/m1'), noOffer));
      });

      it('does not let the user hand the offer to someone else', async () => {
        await assertFails(updateDoc(doc(db(BOB), 'matches/m1'), offerTo(ALICE)));
      });

      it('lets the new owner run the match', async () => {
        await updateDoc(doc(db(BOB), 'matches/m1'), {
          owner: BOB,
          memberIds: [ALICE, BOB],
          ...noOffer,
        });
        await assertSucceeds(updateDoc(doc(db(BOB), 'matches/m1'), { name: 'Ano novo' }));
        await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { name: 'Natal' }));
      });
    });

    describe('listing offers', () => {
      it('lets a user list the matches offered to them', async () => {
        await updateMatch(storedOffer(BOB));
        await assertSucceeds(
          getDocs(query(collection(db(BOB), 'matches'), where('offeredTo', '==', BOB))),
        );
      });

      it('does not let a user list the matches offered to someone else', async () => {
        await updateMatch(storedOffer(BOB));
        await assertFails(
          getDocs(query(collection(db(ALICE), 'matches'), where('offeredTo', '==', BOB))),
        );
      });
    });
  });
});

describe('match codes', () => {
  /**
   * Creates a match `id` with a code, as the app does, in one write.
   */
  function createWithCode(id: string, code = CODE, owner = OWNER, codeMatchId = id) {
    const store = db(owner);
    const batch = writeBatch(store);

    batch.set(doc(store, `matches/${id}`), newMatch(owner));
    batch.set(doc(store, `matches/${id}/private/code`), { code });
    batch.set(doc(store, `matchCodes/${code}`), { matchId: codeMatchId });

    return batch.commit();
  }

  function assignCode(userId: string, code = CODE) {
    const store = db(userId);
    const batch = writeBatch(store);

    batch.set(doc(store, 'matches/m1/private/code'), { code });
    batch.set(doc(store, `matchCodes/${code}`), { matchId: 'm1' });

    return batch.commit();
  }

  describe('taking a code', () => {
    it('lets the owner create a match with its code', async () => {
      await assertSucceeds(createWithCode('new'));
    });

    it('refuses a code another match has', async () => {
      await assertSucceeds(createWithCode('first'));
      await assertFails(createWithCode('second'));
      await assertFails(createWithCode('second', CODE, ALICE));
    });

    it.each(['K7M2Q', 'K7M2QXA', 'k7m2qx', 'K7M2Q0', 'K7M2QO', 'K7M2Q1', 'K7M2QI', 'K7M2QL'])(
      'refuses the malformed code %s',
      async (code) => {
        await assertFails(createWithCode('new', code));
      },
    );

    it('refuses a code that has no record, or one of another match', async () => {
      await seed('players joining');
      await assertFails(setDoc(doc(db(OWNER), 'matches/m1/private/code'), { code: CODE }));
      await assertFails(createWithCode('new', CODE, OWNER, 'other'));
    });

    it('refuses a code record the match does not carry', async () => {
      await seed('players joining');
      await assertFails(setDoc(doc(db(OWNER), `matchCodes/${CODE}`), { matchId: 'm1' }));
    });

    it('lets only the owner give a code to a match without one', async () => {
      await seed('players joining');
      await assertFails(assignCode(ALICE));
      await assertSucceeds(assignCode(OWNER));
    });

    it('never changes the code of a match', async () => {
      await seed('players joining');
      await assertSucceeds(assignCode(OWNER));
      await assertFails(assignCode(OWNER, 'ABCDEF'));
      await assertFails(deleteDoc(doc(db(OWNER), 'matches/m1/private/code')));
      await assertFails(updateDoc(doc(db(OWNER), `matchCodes/${CODE}`), { matchId: 'other' }));
      await assertFails(deleteDoc(doc(db(OWNER), `matchCodes/${CODE}`)));
    });

    it('does not let the owner put the code in the public match', async () => {
      await seed('players joining');
      await assertSucceeds(assignCode(OWNER));
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { code: CODE }));
    });

    it('lets the owner go on running a match that has a code', async () => {
      await assertSucceeds(createWithCode('new'));
      await assertSucceeds(updateDoc(doc(db(OWNER), 'matches/new'), { name: 'Ceia' }));
    });
  });

  describe('seeing the code of a match', () => {
    beforeEach(async () => {
      await seed('players joining');
      await storeCode();
    });

    const readCode = (userId?: string) => getDoc(doc(db(userId), 'matches/m1/private/code'));

    it('lets the owner and the players at the table see it', async () => {
      await assertSucceeds(readCode(OWNER));
      await assertSucceeds(readCode(ALICE));
    });

    it('does not let anyone else see it', async () => {
      await assertFails(readCode(BOB));
      await assertFails(readCode());
    });

    it('does not let a player who left see it', async () => {
      await updateMatch({ activePlayerIds: ['g2'] });
      await assertFails(readCode(ALICE));
    });
  });

  describe('of a match that still keeps its code in public', () => {
    beforeEach(async () => {
      await seed('awaiting');
      await updateMatch({ code: CODE });
      await env.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), `matchCodes/${CODE}`), { matchId: 'm1' });
      });
    });

    /**
     * Gives the match a new private code in place of the public one, as the app
     * does, except for the steps left out.
     */
    function replaceCode(
      userId: string,
      { code = 'ABCDEF', dropOld = true, dropPublic = true, store = true } = {},
    ) {
      const database = db(userId);
      const batch = writeBatch(database);

      if (dropPublic) {
        batch.update(doc(database, 'matches/m1'), { code: deleteField() });
      }

      if (dropOld) {
        batch.delete(doc(database, `matchCodes/${CODE}`));
      }

      if (store) {
        batch.set(doc(database, 'matches/m1/private/code'), { code });
        batch.set(doc(database, `matchCodes/${code}`), { matchId: 'm1' });
      }

      return batch.commit();
    }

    it('lets only the owner replace it with a private one', async () => {
      await assertFails(replaceCode(ALICE));
      await assertFails(replaceCode(BOB));
      await assertSucceeds(replaceCode(OWNER));
    });

    it('does not let the owner keep the code everyone could read', async () => {
      await assertFails(replaceCode(OWNER, { dropOld: false }));
      await assertFails(replaceCode(OWNER, { code: CODE, dropOld: false }));
      await assertFails(setDoc(doc(db(OWNER), 'matches/m1/private/code'), { code: CODE }));
    });

    it('does not let the owner leave the match without a code', async () => {
      await assertFails(replaceCode(OWNER, { store: false }));
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { code: deleteField() }));
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1'), { code: null }));
    });

    it('does not let anyone free the code while the match keeps it', async () => {
      await assertFails(replaceCode(OWNER, { dropPublic: false }));
      await assertFails(deleteDoc(doc(db(OWNER), `matchCodes/${CODE}`)));
      await assertFails(deleteDoc(doc(db(BOB), `matchCodes/${CODE}`)));
    });

    it('never frees the private code', async () => {
      await assertSucceeds(replaceCode(OWNER));
      await assertFails(deleteDoc(doc(db(OWNER), 'matchCodes/ABCDEF')));
    });

    it('still lets the previous app create one', async () => {
      const store = db(OWNER);
      const batch = writeBatch(store);

      batch.set(doc(store, 'matches/new'), { ...newMatch(), code: 'ABCDEF' });
      batch.set(doc(store, 'matchCodes/ABCDEF'), { matchId: 'new' });
      await assertSucceeds(batch.commit());
    });
  });

  describe('opening a match', () => {
    beforeEach(async () => {
      await seed('players joining');
      await storeCode();
    });

    it('lets anyone read the code while players are joining', async () => {
      await assertSucceeds(getDoc(doc(db(BOB), `matchCodes/${CODE}`)));
      await assertSucceeds(getDoc(doc(db(), `matchCodes/${CODE}`)));
    });

    it.each(['awaiting', 'bidding', 'playing', 'scoring', 'closed'])(
      'refuses it while the match is %s',
      async (status) => {
        await updateMatch({ status });
        await assertFails(getDoc(doc(db(BOB), `matchCodes/${CODE}`)));
        await assertFails(getDoc(doc(db(OWNER), `matchCodes/${CODE}`)));
      },
    );

    it('opens it again once the owner reopens the match to players', async () => {
      await updateMatch({ status: 'awaiting' });
      await updateMatch({ status: 'players joining' });
      await assertSucceeds(getDoc(doc(db(BOB), `matchCodes/${CODE}`)));
    });

    it('lets anyone find out that no match has a code', async () => {
      await assertSucceeds(getDoc(doc(db(BOB), 'matchCodes/ABCDEF')));
    });

    it('does not let anyone list the codes', async () => {
      await assertFails(getDocs(collection(db(OWNER), 'matchCodes')));
    });
  });
});

describe('hands', () => {
  describe('owner', () => {
    it('lets the owner deal a new hand and start bidding in one batch', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({ currentHandId: null, handsPlayed: 1 });

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
        index: 1,
        cardsPerHand: 2,
        leadPlayer: 'g2',
        playerTurn: 'g2',
        players: [ALICE, 'g2'],
        entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
        bidSum: 0,
        createdAt: serverTimestamp(),
        closedAt: null,
      });
      batch.update(doc(ownerDb, 'matches/m1'), { status: 'bidding', currentHandId: 'h1' });

      await assertSucceeds(batch.commit());
    });

    describe('cards per hand and trump color', () => {
      async function deal(cardsPerHand: number, changes: Record<string, unknown> = {}) {
        await seed('awaiting', { closedAt: joinedAt });
        await updateMatch({ currentHandId: null, handsPlayed: 1 });

        const ownerDb = db(OWNER);
        const batch = writeBatch(ownerDb);

        batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
          index: 1,
          cardsPerHand,
          leadPlayer: 'g2',
          playerTurn: 'g2',
          players: [ALICE, 'g2'],
          entries: {
            [ALICE]: { bid: null, tricksWon: null },
            g2: { bid: null, tricksWon: null },
          },
          bidSum: 0,
          createdAt: serverTimestamp(),
          closedAt: null,
          ...changes,
        });
        batch.update(doc(ownerDb, 'matches/m1'), { status: 'bidding', currentHandId: 'h1' });

        return batch.commit();
      }

      it('lets the owner deal the whole deck between the players', async () => {
        await assertSucceeds(deal(40));
      });

      it('does not let the owner deal more cards than the deck has', async () => {
        await assertFails(deal(41));
      });

      it('does not let the owner deal with a trump color, set only once the hand exists', async () => {
        await assertFails(deal(2, { trumpColor: 'blue' }));
      });
    });

    it('does not let the owner deal while a move to another seat is in progress', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({
        currentHandId: null,
        handsPlayed: 1,
        seatMove: 'move-1',
        seatMoveBy: OWNER,
        seatMoveAt: liveMoveTime(),
      });

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
        index: 1,
        cardsPerHand: 2,
        leadPlayer: 'g2',
        playerTurn: 'g2',
        players: [ALICE, 'g2'],
        entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
        bidSum: 0,
        createdAt: serverTimestamp(),
        closedAt: null,
      });
      batch.update(doc(ownerDb, 'matches/m1'), { status: 'bidding', currentHandId: 'h1' });

      await assertFails(batch.commit());
    });

    it('does not let the owner deal by clearing a live seat move', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({
        currentHandId: null,
        handsPlayed: 1,
        seatMove: 'move-3',
        seatMoveBy: 'other-holder',
        seatMoveAt: liveMoveTime(),
      });

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
        index: 1,
        cardsPerHand: 2,
        leadPlayer: 'g2',
        playerTurn: 'g2',
        players: [ALICE, 'g2'],
        entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
        bidSum: 0,
        createdAt: serverTimestamp(),
        closedAt: null,
      });
      batch.update(doc(ownerDb, 'matches/m1'), {
        status: 'bidding',
        currentHandId: 'h1',
        seatMove: null,
        seatMoveAt: serverTimestamp(),
        seatMoveBy: null,
      });

      await assertFails(batch.commit());
    });

    it('lets the owner deal while clearing an abandoned seat move', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({
        currentHandId: null,
        handsPlayed: 1,
        seatMove: 'move-3',
        seatMoveBy: 'other-holder',
        seatMoveAt: joinedAt,
      });

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
        index: 1,
        cardsPerHand: 2,
        leadPlayer: 'g2',
        playerTurn: 'g2',
        players: [ALICE, 'g2'],
        entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
        bidSum: 0,
        createdAt: serverTimestamp(),
        closedAt: null,
      });
      batch.update(doc(ownerDb, 'matches/m1'), {
        status: 'bidding',
        currentHandId: 'h1',
        seatMove: null,
        seatMoveAt: null,
        seatMoveBy: null,
      });

      await assertSucceeds(batch.commit());
    });

    it('does not let the owner deal a hand while another one is open', async () => {
      await seed('bidding');

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
        index: 1,
        cardsPerHand: 2,
        leadPlayer: 'g2',
        playerTurn: 'g2',
        players: [ALICE, 'g2'],
        entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
        bidSum: 0,
        createdAt: serverTimestamp(),
        closedAt: null,
      });
      batch.update(doc(ownerDb, 'matches/m1'), { currentHandId: 'h1' });

      await assertFails(batch.commit());
    });

    it('does not let the owner deal a hand out of sequence', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({ currentHandId: null, handsPlayed: 2 });

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.set(doc(ownerDb, 'matches/m1/hands/h1'), {
        index: 1,
        cardsPerHand: 2,
        leadPlayer: 'g2',
        playerTurn: 'g2',
        players: [ALICE, 'g2'],
        entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
        bidSum: 0,
        createdAt: serverTimestamp(),
        closedAt: null,
      });
      batch.update(doc(ownerDb, 'matches/m1'), { status: 'bidding', currentHandId: 'h1' });

      await assertFails(batch.commit());
    });

    it('does not let the owner deal a hand the match does not point at', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({ currentHandId: null });
      await assertFails(
        setDoc(doc(db(OWNER), 'matches/m1/hands/h1'), {
          index: 1,
          cardsPerHand: 2,
          leadPlayer: 'g2',
          playerTurn: 'g2',
          players: [ALICE, 'g2'],
          entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: null, tricksWon: null } },
          bidSum: 0,
          createdAt: serverTimestamp(),
          closedAt: null,
        }),
      );
    });

    it('lets the owner close the current hand and clear the pointer in one batch', async () => {
      await seed('scoring');

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.update(doc(ownerDb, 'matches/m1/hands/h0'), { closedAt: serverTimestamp() });
      batch.update(doc(ownerDb, 'matches/m1'), {
        status: 'awaiting',
        currentHandId: null,
        handsPlayed: 1,
      });

      await assertSucceeds(batch.commit());
    });

    it('does not let the owner close a hand without counting it', async () => {
      await seed('scoring');

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.update(doc(ownerDb, 'matches/m1/hands/h0'), { closedAt: serverTimestamp() });
      batch.update(doc(ownerDb, 'matches/m1'), { status: 'awaiting', currentHandId: null });

      await assertFails(batch.commit());
    });

    it('does not let the owner close the match in the write that closes the hand', async () => {
      await seed('scoring');

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.update(doc(ownerDb, 'matches/m1/hands/h0'), { closedAt: serverTimestamp() });
      batch.update(doc(ownerDb, 'matches/m1'), {
        status: 'closed',
        currentHandId: null,
        handsPlayed: 1,
      });

      await assertFails(batch.commit());
    });

    it('does not let the owner count a hand that was discarded', async () => {
      await seed('bidding');

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.delete(doc(ownerDb, 'matches/m1/hands/h0'));
      batch.update(doc(ownerDb, 'matches/m1'), {
        status: 'awaiting',
        currentHandId: null,
        handsPlayed: 1,
      });

      await assertFails(batch.commit());
    });

    it('does not let the owner close a hand without clearing the pointer', async () => {
      await seed('scoring');
      await assertFails(
        updateDoc(doc(db(OWNER), 'matches/m1/hands/h0'), { closedAt: serverTimestamp() }),
      );
    });

    it('does not let the owner reopen a closed hand', async () => {
      await seed('awaiting', { closedAt: joinedAt });
      await updateMatch({ currentHandId: null });
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1/hands/h0'), { closedAt: null }));
    });

    it('lets the owner discard the current hand and clear the pointer in one batch', async () => {
      await seed('bidding');

      const ownerDb = db(OWNER);
      const batch = writeBatch(ownerDb);

      batch.delete(doc(ownerDb, 'matches/m1/hands/h0'));
      batch.update(doc(ownerDb, 'matches/m1'), { status: 'awaiting', currentHandId: null });

      await assertSucceeds(batch.commit());
    });

    it('does not let the owner discard the current hand and keep pointing at it', async () => {
      await seed('bidding');
      await assertFails(deleteDoc(doc(db(OWNER), 'matches/m1/hands/h0')));
    });

    it('lets the owner record a bid for any player', async () => {
      await seed('bidding');
      await assertSucceeds(
        updateDoc(doc(db(OWNER), 'matches/m1/hands/h0'), { 'entries.g2.bid': 1 }),
      );
    });

    it('does not let the owner change the index of a hand', async () => {
      await seed('bidding');
      await assertFails(updateDoc(doc(db(OWNER), 'matches/m1/hands/h0'), { index: 5 }));
    });

    it('does not let anyone but the owner change or delete a hand', async () => {
      await seed('bidding');
      await assertFails(updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { cardsPerHand: 1 }));
      await assertFails(deleteDoc(doc(db(ALICE), 'matches/m1/hands/h0')));
    });

    it('does not let anyone else deal a hand', async () => {
      await seed('awaiting');
      await assertFails(
        setDoc(doc(db(ALICE), 'matches/m1/hands/h9'), {
          index: 9,
          cardsPerHand: 1,
          leadPlayer: ALICE,
          playerTurn: ALICE,
          players: [ALICE],
          entries: {},
          bidSum: 0,
          createdAt: serverTimestamp(),
          closedAt: null,
        }),
      );
    });
  });

  describe('trump color', () => {
    const setColor = (userId: string | undefined, trumpColor: unknown) =>
      updateDoc(doc(db(userId), 'matches/m1/hands/h0'), { trumpColor });

    it('lets the owner set, change and clear it in every phase of the hand', async () => {
      for (const status of ['bidding', 'playing', 'scoring']) {
        await seed(status);

        for (const color of ['red', 'green', 'yellow', 'blue', null]) {
          await assertSucceeds(setColor(OWNER, color));
        }
      }
    });

    it('does not let the owner set anything but a color of the deck', async () => {
      await seed('bidding');

      for (const color of ['orange', '', 1, ['red']]) {
        await assertFails(setColor(OWNER, color));
      }
    });

    it('does not let anyone else set it: a player on turn, another user or a visitor', async () => {
      await seed('bidding');

      for (const userId of [ALICE, BOB, undefined]) {
        await assertFails(setColor(userId, 'red'));
      }
    });

    it('does not let a player set it along with their own bid or result', async () => {
      await seed('bidding');
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          [`entries.${ALICE}.bid`]: 1,
          playerTurn: 'g2',
          bidSum: 1,
          trumpColor: 'red',
        }),
      );

      await seed('scoring');
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          [`entries.${ALICE}.tricksWon`]: 1,
          trumpColor: 'red',
        }),
      );
    });

    it('does not let the owner set, change or clear it once the hand is closed', async () => {
      const closed = { closedAt: joinedAt };

      await seed('awaiting', closed);
      await updateMatch({ currentHandId: null });
      await assertFails(setColor(OWNER, 'red'));

      await seed('awaiting', { ...closed, trumpColor: 'green' });
      await updateMatch({ currentHandId: null });
      await assertFails(setColor(OWNER, 'red'));
      await assertFails(setColor(OWNER, null));
      await assertFails(setColor(OWNER, deleteField()));

      // Its bids and results can still be corrected.
      await assertSucceeds(
        updateDoc(doc(db(OWNER), 'matches/m1/hands/h0'), { 'entries.g2.bid': 1 }),
      );
    });

    it('does not let the owner set it once the match is closed', async () => {
      await seed('closed');
      await assertFails(setColor(OWNER, 'red'));
    });
  });

  describe('own bid', () => {
    /**
     * Alice bids `bid` and passes the turn to `playerTurn`, adding her bid to
     * the `bidsBefore` already placed.
     */
    function placeOwnBid(bid: number, playerTurn: null | string, bidsBefore = 0) {
      return updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
        [`entries.${ALICE}.bid`]: bid,
        playerTurn,
        bidSum: bidsBefore + bid,
      });
    }

    it('lets a player bid on their turn and pass the turn on', async () => {
      await seed('bidding');
      await assertSucceeds(placeOwnBid(1, 'g2'));
    });

    it('does not let a player bid out of turn', async () => {
      await seed('bidding', { playerTurn: 'g2' });
      await assertFails(placeOwnBid(1, 'g2'));
    });

    it('does not let a player bid more than the cards per hand', async () => {
      await seed('bidding');
      await assertFails(placeOwnBid(3, 'g2'));
    });

    it('does not let a player change a bid already submitted', async () => {
      await seed('bidding', {
        entries: { [ALICE]: { bid: 1, tricksWon: null }, g2: { bid: null, tricksWon: null } },
      });
      await assertFails(placeOwnBid(2, 'g2', 1));
    });

    it('does not let a player bid for someone else', async () => {
      await seed('bidding');
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          'entries.g2.bid': 1,
          'playerTurn': 'g2',
          'bidSum': 1,
        }),
      );
    });

    it('does not let a player keep the turn', async () => {
      await seed('bidding');
      await assertFails(placeOwnBid(1, ALICE));
    });

    it('does not let a player leave the bid sum out of step with the bids', async () => {
      await seed('bidding');
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          [`entries.${ALICE}.bid`]: 1,
          playerTurn: 'g2',
        }),
      );
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          [`entries.${ALICE}.bid`]: 1,
          playerTurn: 'g2',
          bidSum: 0,
        }),
      );
    });

    describe('under the mustEqual rule', () => {
      beforeEach(async () => {
        await seed('bidding', {
          entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: 1, tricksWon: null } },
        });
        await updateMatch({ 'settings.bidSumRule': 'mustEqual' });
      });

      it('lets the last player bid what makes the sum equal the tricks', async () => {
        await assertSucceeds(placeOwnBid(1, null, 1));
      });

      it('does not let the last player leave the sum short of the tricks', async () => {
        await assertFails(placeOwnBid(0, null, 1));
      });

      it('does not let a player push the sum past the tricks', async () => {
        await seed('bidding', {
          players: [ALICE, 'g2', 'g3'],
          entries: {
            [ALICE]: { bid: null, tricksWon: null },
            g2: { bid: 2, tricksWon: null },
            g3: { bid: null, tricksWon: null },
          },
        });
        await updateMatch({ 'settings.bidSumRule': 'mustEqual' });
        await assertFails(placeOwnBid(1, 'g3', 2));
      });

      describe('filling in the forced bids', () => {
        const threePlayers = (g2: null | number = null) => ({
          players: [ALICE, 'g2', 'g3'],
          cardsPerHand: 3,
          entries: {
            [ALICE]: { bid: null, tricksWon: null },
            g2: { bid: g2, tricksWon: null },
            g3: { bid: null, tricksWon: null },
          },
        });

        async function seedThree(g2: null | number = null, rule = 'mustEqual') {
          await seed('bidding', threePlayers(g2));
          await updateMatch({ 'settings.bidSumRule': rule });
        }

        function bidAndFill(bid: number, fills: Record<string, number>, bidSum: number) {
          const changes: Record<string, unknown> = {
            [`entries.${ALICE}.bid`]: bid,
            playerTurn: null,
            bidSum,
          };

          for (const [id, value] of Object.entries(fills)) {
            changes[`entries.${id}.bid`] = value;
          }

          return updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), changes);
        }

        it('lets a bid that reaches the tricks fill in zero for everyone left', async () => {
          await seedThree();
          await assertSucceeds(bidAndFill(3, { g2: 0, g3: 0 }, 3));
        });

        it('lets the second to last bid fill in the last one', async () => {
          await seedThree(1);
          await assertSucceeds(bidAndFill(1, { g3: 1 }, 3));
        });

        it('does not let a fill differ from the forced bid', async () => {
          await seedThree(1);
          await assertFails(bidAndFill(1, { g3: 0 }, 2));
        });

        it('does not let a player fill in bids that are not forced yet', async () => {
          await seedThree();
          await assertFails(
            updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
              [`entries.${ALICE}.bid`]: 1,
              'entries.g2.bid': 2,
              'playerTurn': 'g3',
              'bidSum': 3,
            }),
          );
        });

        it('does not let a player fill in two bids above zero', async () => {
          await seed('bidding', { ...threePlayers(), cardsPerHand: 4 });
          await updateMatch({ 'settings.bidSumRule': 'mustEqual' });
          await assertFails(bidAndFill(2, { g2: 1, g3: 1 }, 4));
        });

        it('does not let a player change a bid already placed', async () => {
          await seedThree(1);
          await assertFails(bidAndFill(2, { g2: 0, g3: 0 }, 2));
        });

        it('does not let a fill skip a seat with tricks but no bid', async () => {
          await seed('bidding', {
            players: [ALICE, 'g2', 'g3', 'g4'],
            cardsPerHand: 3,
            bidSum: 1,
            entries: {
              [ALICE]: { bid: null, tricksWon: null },
              g2: { bid: null, tricksWon: 1 },
              g3: { bid: 1, tricksWon: null },
              g4: { bid: null, tricksWon: null },
            },
          });
          await updateMatch({ 'settings.bidSumRule': 'mustEqual' });
          await assertFails(bidAndFill(1, { g4: 1 }, 3));
        });

        it.each(['free', 'mustNotEqual'])('does not fill in bids under %s', async (rule) => {
          await seedThree(null, rule);
          await assertFails(bidAndFill(3, { g2: 0, g3: 0 }, 3));
        });
      });
    });

    describe('under the mustNotEqual rule', () => {
      beforeEach(async () => {
        await seed('bidding', {
          entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: 1, tricksWon: null } },
        });
        await updateMatch({ 'settings.bidSumRule': 'mustNotEqual' });
      });

      it('does not let the last player make the sum equal the tricks', async () => {
        await assertFails(placeOwnBid(1, null, 1));
      });

      it('lets the last player make any other sum', async () => {
        await assertSucceeds(placeOwnBid(0, null, 1));
      });
    });

    it('checks a full table of 20 players within the rules limits', async () => {
      const others = Array.from({ length: 19 }, (_, index) => `g${index + 2}`);
      const entries: Record<string, { bid: null | number; tricksWon: null }> = {
        [ALICE]: { bid: null, tricksWon: null },
      };

      for (const id of others) {
        entries[id] = { bid: 0, tricksWon: null };
      }

      const fullTable = { players: [...others, ALICE], cardsPerHand: 4, entries };

      await seed('bidding', fullTable);
      await updateMatch({ 'settings.bidSumRule': 'mustNotEqual' });
      await assertSucceeds(placeOwnBid(3, null));

      await seed('bidding', fullTable);
      await updateMatch({ 'settings.bidSumRule': 'mustEqual' });
      await assertSucceeds(placeOwnBid(4, null));

      entries.g2 = { bid: null, tricksWon: null };
      await seed('bidding', fullTable);
      await assertSucceeds(placeOwnBid(1, 'g2'));

      // Under mustEqual, a first bid of every trick fills in 0 for the other 19.
      const fills: Record<string, unknown> = {};

      for (const id of others) {
        entries[id] = { bid: null, tricksWon: null };
        fills[`entries.${id}.bid`] = 0;
      }

      await seed('bidding', fullTable);
      await updateMatch({ 'settings.bidSumRule': 'mustEqual' });
      await assertSucceeds(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          ...fills,
          [`entries.${ALICE}.bid`]: 4,
          playerTurn: null,
          bidSum: 4,
        }),
      );
    });

    describe('passing the turn', () => {
      const fourPlayers = {
        players: [ALICE, 'g2', 'g3', 'g4'],
        entries: {
          [ALICE]: { bid: null, tricksWon: null },
          g2: { bid: 0, tricksWon: null },
          g3: { bid: null, tricksWon: null },
          g4: { bid: null, tricksWon: null },
        },
      };

      it('does not let a player pass the turn to someone who already bid', async () => {
        await seed('bidding', fourPlayers);
        await assertFails(placeOwnBid(1, 'g2'));
      });

      it('lets a player pass the turn to the next one round the table who has not bid', async () => {
        await seed('bidding', fourPlayers);
        await assertSucceeds(placeOwnBid(1, 'g3'));
      });

      it('does not let a player skip someone who has not bid', async () => {
        await seed('bidding', fourPlayers);
        await assertFails(placeOwnBid(1, 'g4'));
      });

      it('goes round the table past the last seat', async () => {
        await seed('bidding', {
          ...fourPlayers,
          players: ['g3', 'g4', ALICE, 'g2'],
          entries: { ...fourPlayers.entries, g3: { bid: 0, tricksWon: null } },
        });
        await assertSucceeds(placeOwnBid(1, 'g4'));
      });

      it('does not let a player end the bidding while others have not bid', async () => {
        await seed('bidding', fourPlayers);
        await assertFails(placeOwnBid(1, null));
      });

      it('lets the last player to bid end the bidding', async () => {
        await seed('bidding', {
          entries: { [ALICE]: { bid: null, tricksWon: null }, g2: { bid: 1, tricksWon: null } },
        });
        await assertSucceeds(placeOwnBid(0, null, 1));
      });

      it('does not let a player pass the turn to someone outside the hand', async () => {
        await seed('bidding');
        await assertFails(placeOwnBid(1, BOB));
      });
    });
  });
  describe('own report', () => {
    const entries = { [ALICE]: { bid: 1, tricksWon: null }, g2: { bid: 0, tricksWon: null } };

    it('lets a player report their tricks won while scoring', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await assertSucceeds(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 2 }),
      );
    });

    it('does not let a player report before scoring', async () => {
      await seed('playing', { entries, playerTurn: null });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 2 }),
      );
    });

    it('does not let a player change their bid while reporting', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), {
          [`entries.${ALICE}`]: { bid: 2, tricksWon: 2 },
        }),
      );
    });

    it('does not let a player change a result already reported', async () => {
      await seed('scoring', {
        entries: { [ALICE]: { bid: 1, tricksWon: 1 }, g2: { bid: 0, tricksWon: null } },
        playerTurn: null,
      });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 2 }),
      );
    });

    it('does not let a player report more tricks than the cards per hand', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 3 }),
      );
    });

    it('does not let a player report for someone else', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { 'entries.g2.tricksWon': 2 }),
      );
    });

    it('does not let a player who left report', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await updateMatch({ activePlayerIds: ['g2'] });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 2 }),
      );
    });

    it('does not let a player report on a hand that is not the current one', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await updateMatch({ currentHandId: 'h1' });
      await assertFails(
        updateDoc(doc(db(ALICE), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 2 }),
      );
    });

    it('does not let a signed-out visitor report', async () => {
      await seed('scoring', { entries, playerTurn: null });
      await assertFails(
        updateDoc(doc(db(), 'matches/m1/hands/h0'), { [`entries.${ALICE}.tricksWon`]: 2 }),
      );
    });
  });
});

describe('users', () => {
  const profile = (overrides: Record<string, unknown> = {}) => ({
    name: 'Alice',
    photoURL: `${AVATAR}/thumbs/svg?seed=abc`,
    updatedAt: serverTimestamp(),
    ...overrides,
  });

  it('lets a user save and read their own profile', async () => {
    await assertSucceeds(setDoc(doc(db(ALICE), `users/${ALICE}`), profile()));
    await assertSucceeds(getDoc(doc(db(ALICE), `users/${ALICE}`)));
  });

  it('accepts a profile without a photo', async () => {
    await assertSucceeds(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ photoURL: null })));
  });

  it('does not let anyone else read or write it', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), `users/${ALICE}`), profile({ updatedAt: joinedAt }));
    });
    await assertFails(getDoc(doc(db(BOB), `users/${ALICE}`)));
    await assertFails(getDoc(doc(db(), `users/${ALICE}`)));
    await assertFails(setDoc(doc(db(BOB), `users/${ALICE}`), profile()));
  });

  it('does not accept an empty, untrimmed or longer than 40 characters name', async () => {
    await assertFails(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ name: '' })));
    await assertFails(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ name: 'A'.repeat(41) })));
    await assertFails(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ name: '   ' })));
    await assertFails(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ name: ' Alice ' })));
  });

  it('does not accept a photo from any other host', async () => {
    await assertFails(
      setDoc(
        doc(db(ALICE), `users/${ALICE}`),
        profile({ photoURL: 'https://tracker.example/pixel.png' }),
      ),
    );
  });

  it('does not accept other fields or a client time', async () => {
    await assertFails(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ email: 'a@b.c' })));
    await assertFails(setDoc(doc(db(ALICE), `users/${ALICE}`), profile({ updatedAt: joinedAt })));
  });

  it('does not let a user delete it', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), `users/${ALICE}`), profile({ updatedAt: joinedAt }));
    });
    await assertFails(deleteDoc(doc(db(ALICE), `users/${ALICE}`)));
  });
});
