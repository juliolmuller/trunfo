import { FirebaseError } from 'firebase/app';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  type DocumentData,
  type FirestoreError,
  getDocFromServer,
  getDocsFromServer,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type Transaction,
  where,
} from 'firebase/firestore';

import {
  allBidsPlaced,
  allowedBids,
  bidsProblem,
  bidSum,
  forcedBids,
  isValidBid,
  nextPlayerTurn,
} from '~/domain/bidding';
import { FOLLOWABLE_STATUSES, matchesToFollow } from '~/domain/following';
import { generateMatchCode } from '~/domain/matchCode';
import { canDelete, canReopen } from '~/domain/permissions';
import {
  activePlayers,
  canBringBackPlayers,
  canChooseAvatar,
  canEditStartingScore,
  canRemovePlayers,
  hasRoomForPlayer,
  isLateJoin,
  movePlayer,
  playerOfUser,
} from '~/domain/players';
import { isValidTricks, scoringProblem } from '~/domain/reporting';
import {
  areSettingsLocked,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  maxCardsPerHand,
  MIN_PLAYERS,
} from '~/domain/settings';
import {
  type DeckColor,
  type Hand,
  type HandEntry,
  type Match,
  type MatchPlayer,
  type MatchSettings,
  MatchStatus,
  type OwnershipOffer,
  type Profile,
  type User,
} from '~/domain/types';

import {
  handFromDoc,
  matchFromDoc,
  playerToDoc,
  profileFromDoc,
  storedPhotoURL,
} from './converters';
import { auth, db } from './firebase';

/**
 * Reads and writes matches. Writes touch only the fields that change, and a
 * transition that changes several fields is written in one transaction, which
 * also checks that it still applies to the current hand.
 */

type Unsubscribe = () => void;

const matchesRef = () => collection(db, 'matches');
const matchRef = (matchId: string) => doc(db, 'matches', matchId);
const matchCodeRef = (code: string) => doc(db, 'matchCodes', code);
const privateCodeRef = (matchId: string) => doc(db, 'matches', matchId, 'private', 'code');
const joinRef = (matchId: string, userId: string) => doc(db, 'matches', matchId, 'joins', userId);
const handsRef = (matchId: string) => collection(db, 'matches', matchId, 'hands');
const handRef = (matchId: string, handId: string) => doc(db, 'matches', matchId, 'hands', handId);

export interface Snapshot<T> {
  data: T;
  /**
   * True while the data comes from the device cache, not yet confirmed by the
   * server.
   */
  fromCache: boolean;
}

export function subscribeMatch(
  matchId: string,
  onNext: (snapshot: Snapshot<Match | null>) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    matchRef(matchId),
    { includeMetadataChanges: true },
    (snapshot) => {
      onNext({
        data: snapshot.exists() ? matchFromDoc(snapshot.id, snapshot.data()) : null,
        fromCache: snapshot.metadata.fromCache,
      });
    },
    onError,
  );
}

export function subscribeHands(
  matchId: string,
  onNext: (hands: Hand[]) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    query(handsRef(matchId), orderBy('index')),
    (snapshot) => onNext(snapshot.docs.map((handDoc) => handFromDoc(handDoc.id, handDoc.data()))),
    onError,
  );
}

/**
 * The matches a user owns or plays in, newest first.
 */
export function subscribeMyMatches(
  userId: string,
  onNext: (matches: Match[]) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      matchesRef(),
      where('memberIds', 'array-contains', userId),
      orderBy('createdAt', 'desc'),
      limit(50),
    ),
    (snapshot) =>
      onNext(snapshot.docs.map((matchDoc) => matchFromDoc(matchDoc.id, matchDoc.data()))),
    onError,
  );
}

/**
 * Every match offered to a user, pending their answer, newest first. There is
 * no limit: the list is the only notice of an offer.
 */
export function subscribeOfferedMatches(
  userId: string,
  onNext: (matches: Match[]) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    query(matchesRef(), where('offeredTo', '==', userId)),
    (snapshot) =>
      onNext(
        snapshot.docs
          .map((matchDoc) => matchFromDoc(matchDoc.id, matchDoc.data()))
          .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime()),
      ),
    onError,
  );
}

/**
 * The matches in progress a user can follow besides their own, newest first.
 * They are sorted here, and not in the query, which would need an index
 * deployed by hand
 * (docs/decisions.md#d20-vercel-publishes-the-security-rules).
 */
export function subscribeMatchesToFollow(
  userId: string,
  onNext: (matches: Match[]) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    query(matchesRef(), where('status', 'in', FOLLOWABLE_STATUSES)),
    (snapshot) =>
      onNext(
        matchesToFollow(
          snapshot.docs.map((matchDoc) => matchFromDoc(matchDoc.id, matchDoc.data())),
          userId,
        ),
      ),
    onError,
  );
}

/**
 * A name cut to `MAX_NAME_LENGTH`, the longest the security rules accept.
 */
function playerName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH).trim();
}

/**
 * A user's player record. Their account name is cut to `MAX_NAME_LENGTH`, the
 * longest name the security rules accept.
 */
function userPlayerDoc(user: User, seat: number, lateJoiner: boolean): DocumentData {
  return playerToDoc(
    {
      kind: 'user',
      name: playerName(user.name),
      userId: user.id,
      photoURL: storedPhotoURL(user.photoURL),
      seat,
      startingScore: 0,
      lateJoiner,
    },
    serverTimestamp(),
  );
}

function isPermissionDenied(error: unknown): boolean {
  return error instanceof FirebaseError && error.code === 'permission-denied';
}

function randomFraction(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 2 ** 32;
}

const CODE_ATTEMPTS = 3;

/**
 * Runs a write that takes a new match code. The security rules refuse a code
 * another match already has, without saying so, so a refused write is tried
 * again with another code.
 */
async function withNewCode(write: (code: string) => Promise<void>): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await write(generateMatchCode(randomFraction));

      return;
    } catch (error) {
      if (attempt === CODE_ATTEMPTS || !isPermissionDenied(error)) {
        throw error;
      }
    }
  }
}

/**
 * Gives a match without a private code its own. One created by an earlier
 * version of the app has a code in its public data, which anyone could read, so
 * that one is given up. Changes nothing if it has a private code by now.
 */
export async function assignMatchCode(matchId: string): Promise<void> {
  await withNewCode((code) =>
    runTransaction(db, async (transaction) => {
      if ((await transaction.get(privateCodeRef(matchId))).exists()) {
        return;
      }

      const publicCode: unknown = (await currentMatchDataIn(transaction, matchId)).code;

      if (typeof publicCode === 'string') {
        transaction.update(matchRef(matchId), { code: deleteField() });
        transaction.delete(matchCodeRef(publicCode));
      }

      transaction.set(privateCodeRef(matchId), { code });
      transaction.set(matchCodeRef(code), { matchId });
    }),
  );
}

/**
 * The code of a match, or `null` while it has none. Only the owner and the
 * players at the table may read it.
 */
export function subscribeMatchCode(
  matchId: string,
  onNext: (code: null | string) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    privateCodeRef(matchId),
    (snapshot) => onNext(snapshot.exists() ? String(snapshot.data().code) : null),
    onError,
  );
}

export type MatchCodeResult =
  { matchId: string; status: 'found' } | { status: 'notFound' } | { status: 'notJoining' };

/**
 * The match a code opens. The security rules refuse a code whose match is not
 * accepting players, so a refusal means just that. Read from the server, never
 * from the device's copy, which could be of when the match still was.
 */
export async function findMatchByCode(code: string): Promise<MatchCodeResult> {
  try {
    const snapshot = await getDocFromServer(matchCodeRef(code));

    return snapshot.exists()
      ? { status: 'found', matchId: String(snapshot.data().matchId) }
      : { status: 'notFound' };
  } catch (error) {
    if (isPermissionDenied(error)) {
      return { status: 'notJoining' };
    }

    throw error;
  }
}

export interface NewMatch {
  name: string;
  /**
   * Whether the owner also plays, taking the first seat.
   */
  ownerPlays: boolean;
  settings: MatchSettings;
}

export async function createMatch(
  owner: User,
  { name, settings, ownerPlays }: NewMatch,
): Promise<string> {
  const ref = doc(matchesRef());

  // A transaction, so creating fails offline instead of queuing: a queued
  // creation could land after the owner tried again, as a second match.
  await withNewCode((code) =>
    runTransaction(db, async (transaction) => {
      // An owner who plays shows their profile as stored now, as when joining.
      const profile = ownerPlays
        ? profileFromDoc((await transaction.get(doc(db, 'users', owner.id))).data())
        : null;
      const player = profile ? { ...owner, ...profile } : owner;

      transaction.set(ref, {
        name: name.trim(),
        owner: owner.id,
        createdBy: owner.id,
        createdAt: serverTimestamp(),
        status: MatchStatus.PLAYERS_JOINING,
        settings,
        players: ownerPlays ? { [owner.id]: userPlayerDoc(player, 1, false) } : {},
        memberIds: [owner.id],
        currentHandId: null,
        handsPlayed: 0,
        activePlayerIds: ownerPlays ? [owner.id] : [],
        lastSeat: ownerPlays ? 1 : 0,
      });
      transaction.set(privateCodeRef(ref.id), { code });
      transaction.set(matchCodeRef(code), { matchId: ref.id });
    }),
  );

  return ref.id;
}

/**
 * Thrown when a player would be the 21st at the table.
 */
export class MatchFullError extends Error {
  public constructor() {
    super(`A match has at most ${MAX_PLAYERS} players.`);
    this.name = 'MatchFullError';
  }
}

/**
 * Adds a player in the next free seat, read from the server, so two players
 * added at once never share a seat and the table never passes `MAX_PLAYERS`.
 * Adding a player who is already in the match changes nothing.
 */
async function addPlayerInTransaction(
  matchId: string,
  build: (seat: number, match: Match, profile: null | Profile) => DocumentData,
  playerId: string,
  member?: { code: null | string; id: string },
): Promise<void> {
  const memberId = member?.id;

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(matchRef(matchId));
    const match = matchFromDoc(snapshot.id, snapshot.data() ?? {});
    const existing = match.players.find((player) => player.id === playerId);

    if (existing) {
      // A user removed earlier comes back with the record they kept, only on
      // their own and while players are joining (docs/rules.md#players-leaving).
      if (existing.active || existing.kind !== 'user' || memberId !== playerId) {
        return;
      }

      if (!canBringBackPlayers(match)) {
        throw new PlayersNotJoiningError();
      }

      if (!hasRoomForPlayer(match)) {
        throw new MatchFullError();
      }

      transaction.update(matchRef(matchId), { activePlayerIds: arrayUnion(playerId) });

      return;
    }

    if (!hasRoomForPlayer(match)) {
      throw new MatchFullError();
    }

    // A user joining shows their profile as stored now, read in the same
    // transaction, so a profile saved meanwhile can't be missed: the save
    // either sees this match in their list or this join sees the new profile.
    // A user coming back keeps the record they had, so needs no profile.
    const profile = memberId
      ? profileFromDoc((await transaction.get(doc(db, 'users', memberId))).data())
      : null;
    const seat = match.lastSeat + 1;
    const changes: DocumentData = {
      [`players.${playerId}`]: build(seat, match, profile),
      activePlayerIds: arrayUnion(playerId),
      lastSeat: seat,
    };

    if (memberId) {
      if (typeof snapshot.data()?.code === 'string') {
        throw new PublicMatchCodeError();
      }

      changes.memberIds = arrayUnion(memberId);
      // The security rules let the user in only if this is the match's code.
      transaction.set(joinRef(matchId, memberId), {
        code: member.code,
        joinedAt: serverTimestamp(),
      });
    }

    transaction.update(matchRef(matchId), changes);
  });
}

/**
 * Thrown when a user joins without the code of the match.
 */
export class WrongMatchCodeError extends Error {
  public constructor(message = 'This is not the code of the match.') {
    super(message);
    this.name = 'WrongMatchCodeError';
  }
}

/**
 * Thrown when a user joins a match created by an earlier version of the app,
 * whose code is still in its public data. The security rules take no one until
 * its owner opens it and it gets a private code (assignMatchCode).
 */
export class PublicMatchCodeError extends Error {
  public constructor(message = 'The match has no private code yet.') {
    super(message);
    this.name = 'PublicMatchCodeError';
  }
}

/**
 * Whether `code` opens this match. A code that is refused opens one that is not
 * accepting players, so not the one the user is joining.
 */
async function isCodeOf(matchId: string, code: null | string): Promise<boolean> {
  const result = code === null ? null : await findMatchByCode(code);

  return result?.status === 'found' && result.matchId === matchId;
}

/**
 * Adds the signed-in user as a player, with the code of the match
 * (`WrongMatchCodeError`, `PublicMatchCodeError`). Everyone starts at 0; one
 * joining after the first hand was closed is marked a late joiner, read from
 * the match as it is now, so the owner can set the score the table agrees on
 * (setStartingScore). A user who was removed but kept their record comes back
 * to the table with it instead, without a code.
 */
export async function joinMatch(match: Match, user: User, code: null | string): Promise<void> {
  if (!playerOfUser(match, user.id) && !(await isCodeOf(match.id, code))) {
    throw new WrongMatchCodeError();
  }

  await addPlayerInTransaction(
    match.id,
    (seat, current, profile) =>
      userPlayerDoc(
        profile ? { ...user, ...profile } : user,
        seat,
        isLateJoin(current.handsPlayed),
      ),
    user.id,
    { code, id: user.id },
  );
}

/**
 * Adds a guest player at 0 points. Like a user joining, they are a late joiner
 * when added after the first hand was closed, read from the match in the
 * transaction.
 */
export async function addGuest(match: Match, name: string): Promise<void> {
  const id = doc(collection(db, 'ids')).id;

  await addPlayerInTransaction(
    match.id,
    (seat, current) =>
      playerToDoc(
        {
          kind: 'guest',
          name: name.trim(),
          userId: null,
          photoURL: null,
          seat,
          startingScore: 0,
          lateJoiner: isLateJoin(current.handsPlayed),
        },
        serverTimestamp(),
      ),
    id,
  );
}

/**
 * Thrown when a player record is no longer the one the owner saw (`joinedAt`):
 * the player was removed, and maybe joined again, meanwhile.
 */
export class StalePlayerError extends Error {
  public constructor(message = 'The player changed in the meantime.') {
    super(message);
    this.name = 'StalePlayerError';
  }
}

/**
 * Thrown when another session is still saving a move to another seat. A long
 * move is saved in hops and holds a reservation on the match until it ends
 * (docs/decisions.md#d19-the-owner-drags-players-to-other-seats).
 */
export class SeatMoveInProgressError extends Error {
  public constructor(message = 'The table is being reordered.') {
    super(message);
    this.name = 'SeatMoveInProgressError';
  }
}

/**
 * The stored record of `player`, if it is still the one the owner saw.
 */
function sameRecord(match: Match, player: MatchPlayer): MatchPlayer | undefined {
  return match.players.find(
    (candidate) =>
      candidate.id === player.id && candidate.joinedAt.getTime() === player.joinedAt.getTime(),
  );
}

/**
 * Renames a player, bound to the record the owner saw, so a stale rename can't
 * reach a player who was removed and joined again under the same id.
 */
export async function renamePlayer(
  matchId: string,
  player: MatchPlayer,
  name: string,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    if (!sameRecord(await currentMatchIn(transaction, matchId), player)) {
      throw new StalePlayerError();
    }

    transaction.update(matchRef(matchId), { [`players.${player.id}.name`]: name.trim() });
  });
}

/**
 * Thrown when the owner chooses the avatar of a user player, who shows the
 * photo of their own profile.
 */
export class NotGuestError extends Error {
  public constructor(message = 'Only the avatar of a guest can be chosen.') {
    super(message);
    this.name = 'NotGuestError';
  }
}

/**
 * Sets the avatar of a guest, or `null` for their initials
 * (docs/decisions.md#d23-the-owner-chooses-the-avatar-of-guests), bound to the
 * record the owner saw.
 */
export async function setGuestAvatar(
  matchId: string,
  player: MatchPlayer,
  photoURL: null | string,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const current = sameRecord(await currentMatchIn(transaction, matchId), player);

    if (!current) {
      throw new StalePlayerError();
    }

    if (!canChooseAvatar(current)) {
      throw new NotGuestError();
    }

    transaction.update(matchRef(matchId), {
      [`players.${player.id}.photoURL`]: storedPhotoURL(photoURL),
    });
  });
}

/**
 * Thrown when the owner changes the starting score of a player who is not a
 * late joiner: the others start at 0 (docs/rules.md#late-joiners).
 */
export class NotLateJoinerError extends Error {
  public constructor(message = 'Only a late joiner has a starting score to change.') {
    super(message);
    this.name = 'NotLateJoinerError';
  }
}

/**
 * Sets the starting score of a late joiner, the one the table agreed on when
 * they sat down, rounded to a whole number. Bound to the record the owner saw,
 * like a rename.
 */
export async function setStartingScore(
  matchId: string,
  player: MatchPlayer,
  score: number,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const current = sameRecord(await currentMatchIn(transaction, matchId), player);

    if (!current) {
      throw new StalePlayerError();
    }

    if (!canEditStartingScore(current)) {
      throw new NotLateJoinerError();
    }

    transaction.update(matchRef(matchId), {
      [`players.${player.id}.startingScore`]: Math.round(score),
    });
  });
}

/**
 * Thrown when the owner removes a player while a hand is dealt: players leave
 * only between hands (docs/decisions.md#d13-answers-to-open-questions).
 */
export class HandInProgressError extends Error {
  public constructor(message = 'Players leave only between hands.') {
    super(message);
    this.name = 'HandInProgressError';
  }
}

/**
 * Thrown when the owner brings back a player who left while the match is not
 * open to players (`PLAYERS_JOINING`).
 */
export class PlayersNotJoiningError extends Error {
  public constructor(message = 'Players come back only while players are joining.') {
    super(message);
    this.name = 'PlayersNotJoiningError';
  }
}

/**
 * Removes a player, only between hands (`HandInProgressError`). Once a hand was
 * closed (`handsPlayed`), the record stays, marked as having left, so past
 * hands still add up and the player can come back with it; the security rules
 * delete records only before that. The match is read again in a transaction, so
 * two removals at once count the player only once. Nothing happens when the
 * record is no longer the one shown (`joinedAt`): the player was removed and
 * joined again meanwhile.
 */
export async function removePlayer(match: Match, player: MatchPlayer): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(matchRef(match.id));
    const current = matchFromDoc(snapshot.id, snapshot.data() ?? {});
    const stored = sameRecord(current, player);
    const keepRecord = current.handsPlayed > 0;

    if (!stored || (keepRecord && !stored.active)) {
      return;
    }

    if (!canRemovePlayers(current)) {
      throw new HandInProgressError();
    }

    const changes: DocumentData = { activePlayerIds: arrayRemove(stored.id) };

    if (!keepRecord) {
      changes[`players.${stored.id}`] = deleteField();
    }

    if (!keepRecord && stored.userId && stored.userId !== current.owner) {
      changes.memberIds = arrayRemove(stored.userId);
    }

    transaction.update(matchRef(match.id), changes);
  });
}

/**
 * Brings back a player who left, only while the match is open to players
 * (`PlayersNotJoiningError`) and if the table has room for them.
 */
export async function rejoinPlayer(matchId: string, playerId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(matchRef(matchId));
    const match = matchFromDoc(snapshot.id, snapshot.data() ?? {});
    const player = match.players.find((candidate) => candidate.id === playerId);

    if (!player || player.active) {
      return;
    }

    if (!canBringBackPlayers(match)) {
      throw new PlayersNotJoiningError();
    }

    if (!hasRoomForPlayer(match)) {
      throw new MatchFullError();
    }

    transaction.update(matchRef(matchId), { activePlayerIds: arrayUnion(playerId) });
  });
}

/**
 * How long a move saved in hops may hold its reservation on the match after its
 * latest hop. The hops follow each other at once; the limit only lets another
 * session recover the table if the tab that started the move closed midway. The
 * security rules enforce the same limit with server time.
 */
export const SEAT_MOVE_TTL_MS = 30_000;

/**
 * The reservation that goes with the match while a long move is saved in hops.
 */
interface SeatMoveReservation {
  /**
   * Whether this hop starts the reservation or ends it; a middle hop is
   * neither.
   */
  first: boolean;
  id: string;
  last: boolean;
}

/**
 * Clears a reservation the rules accepted as abandoned, or that was not held.
 */
const NO_SEAT_MOVE: DocumentData = { seatMove: null, seatMoveAt: null, seatMoveBy: null };

/**
 * Clears a reservation from the session that holds it, stamped with the time of
 * the write so the rules know it is the holder finishing or releasing it.
 */
function holderClearsSeatMove(): DocumentData {
  return { seatMove: null, seatMoveAt: serverTimestamp(), seatMoveBy: null };
}

/**
 * The signed-in owner's id, whose reservation the move takes. The security
 * rules only let the holder renew or clear a reservation before it expires.
 */
function ownerUid(): string {
  const id = auth.currentUser?.uid;

  if (!id) {
    throw new Error('A signed-in owner is required to move players.');
  }

  return id;
}

/**
 * The id of the reservation on a stored match, if any.
 */
function seatMoveId(data: DocumentData): null | string {
  return typeof data.seatMove === 'string' && data.seatMove !== '' ? data.seatMove : null;
}

/**
 * Whether the stored match holds a reservation that has not expired. A missing
 * timestamp is the one written with a server timestamp in the same transaction
 * or the test double; treat it as live.
 */
function seatMoveLive(data: DocumentData, now = Date.now()): boolean {
  if (seatMoveId(data) === null) {
    return false;
  }

  const at: unknown = data.seatMoveAt;
  const startedAt =
    at instanceof Timestamp ? at.toDate().getTime() : at instanceof Date ? at.getTime() : null;

  return startedAt === null || now - startedAt < SEAT_MOVE_TTL_MS;
}

/**
 * The seat changes of a move, bound to the table the owner saw (`seen`: who sat
 * where, and which records), so a stale order can't land after someone came
 * back, left or moved meanwhile.
 */
function seatChanges(
  match: Match,
  seen: readonly MatchPlayer[],
  players: readonly MatchPlayer[],
): DocumentData {
  const table = activePlayers(match.players);
  const ordered = activePlayers(seen);
  const unchanged =
    table.length === ordered.length
    && table.every((player, index) => {
      const saw = ordered[index];

      return (
        !!saw
        && player.id === saw.id
        && player.seat === saw.seat
        && player.joinedAt.getTime() === saw.joinedAt.getTime()
      );
    });
  const changes: DocumentData = {};

  for (const player of players) {
    if (!unchanged || !sameRecord(match, player)) {
      throw new StalePlayerError();
    }

    changes[`players.${player.id}.seat`] = player.seat;
  }

  return changes;
}

/**
 * Saves the seats of every player in one write, after the owner reorders the
 * table. Refuses while another session holds a move reservation; one left
 * behind by an abandoned move is cleared along with the seats.
 */
export async function saveSeats(
  matchId: string,
  seen: readonly MatchPlayer[],
  players: readonly MatchPlayer[],
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { data, match } = await currentMatchStateIn(transaction, matchId);

    if (seatMoveLive(data)) {
      throw new SeatMoveInProgressError();
    }

    const changes = seatChanges(match, seen, players);

    if (seatMoveId(data) !== null) {
      Object.assign(changes, NO_SEAT_MOVE);
    }

    transaction.update(matchRef(matchId), changes);
  });
}

/**
 * One hop of a move saved across several writes. The first hop takes the
 * reservation on the match, the hops inside it require the same one, and the
 * last hop releases it, all in the same transaction as the seats.
 */
async function saveSeatHop(
  matchId: string,
  seen: readonly MatchPlayer[],
  players: readonly MatchPlayer[],
  reservation: SeatMoveReservation,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { data, match } = await currentMatchStateIn(transaction, matchId);
    const current = seatMoveId(data);
    const changes = seatChanges(match, seen, players);
    const otherMoveLive = current !== null && current !== reservation.id && seatMoveLive(data);

    if (reservation.first) {
      if (otherMoveLive) {
        throw new SeatMoveInProgressError();
      }

      if (current !== reservation.id) {
        changes.seatMove = reservation.id;
        changes.seatMoveBy = ownerUid();
      }

      changes.seatMoveAt = serverTimestamp();
    } else {
      if (current !== reservation.id) {
        if (otherMoveLive) {
          throw new SeatMoveInProgressError();
        }

        throw new StalePlayerError();
      }

      Object.assign(
        changes,
        reservation.last ? holderClearsSeatMove() : { seatMoveAt: serverTimestamp() },
      );
    }

    transaction.update(matchRef(matchId), changes);
  });
}

/**
 * Drops this move's reservation after a failed hop, when the match still holds
 * it. Best effort: if the write fails too, the reservation expires instead.
 */
async function releaseSeatMove(matchId: string, id: string): Promise<void> {
  try {
    await runTransaction(db, async (transaction) => {
      const data = await currentMatchDataIn(transaction, matchId);

      if (seatMoveId(data) !== id) {
        return;
      }

      transaction.update(matchRef(matchId), holderClearsSeatMove());
    });
  } catch {
    // The reservation expires on its own, so the failure to release it is harmless.
  }
}

/**
 * Most player records one move to another seat changes in a single write. The
 * security rules check each record a write changes, within the 1,000
 * expressions Firestore evaluates per request, so a longer move on a big table
 * is saved in hops
 * (docs/decisions.md#d19-the-owner-drags-players-to-other-seats).
 */
export const MAX_SEATS_PER_WRITE = 10;

/**
 * Moves a player to the position `to` (from 0) at the table the owner saw
 * (`seen`), giving them that seat and moving everyone in between by one seat. A
 * move that changes up to `MAX_SEATS_PER_WRITE` seats is one atomic write. A
 * longer one is saved in hops toward the new seat, each a complete table order
 * of its own, under a reservation on the match that keeps another session from
 * dealing from an intermediate order. A failure midway releases the reservation
 * and leaves the player in a seat on the way.
 */
export async function moveSeat(
  matchId: string,
  seen: readonly MatchPlayer[],
  playerId: string,
  to: number,
  onHop?: (order: readonly MatchPlayer[]) => void,
): Promise<void> {
  let table = activePlayers(seen);
  let at = table.findIndex((player) => player.id === playerId);

  if (at < 0 || to < 0 || to >= table.length) {
    return;
  }

  const positions: number[] = [];

  while (at !== to) {
    at += Math.sign(to - at) * Math.min(Math.abs(to - at), MAX_SEATS_PER_WRITE - 1);
    positions.push(at);
  }

  if (positions.length === 0) {
    return;
  }

  const reservation = positions.length > 1 ? crypto.randomUUID() : null;

  try {
    for (const [index, position] of positions.entries()) {
      const moved = movePlayer(table, playerId, position);
      const changed = moved.filter(
        (player) => table.find((before) => before.id === player.id)?.seat !== player.seat,
      );

      if (reservation === null) {
        await saveSeats(matchId, table, changed);
      } else {
        await saveSeatHop(matchId, table, changed, {
          first: index === 0,
          id: reservation,
          last: index === positions.length - 1,
        });
      }

      table = moved;

      if (index < positions.length - 1) {
        onHop?.(table);
      }
    }
  } catch (error) {
    if (reservation !== null) {
      await releaseSeatMove(matchId, reservation);
    }

    throw error;
  }
}

/**
 * Saves the match name and settings. The settings are fixed from the first hand
 * dealt on, as read in the transaction, so a save sent before the deal and
 * landing after it throws `SettingsLockedError` instead of changing the rules
 * of a hand in progress.
 */
export async function updateMatchDetails(
  matchId: string,
  details: Partial<{ name: string; settings: MatchSettings }>,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (details.settings && areSettingsLocked(match)) {
      throw new SettingsLockedError();
    }

    transaction.update(matchRef(matchId), { ...details });
  });
}

/**
 * The match state the owner saw when they chose a status, which a status change
 * is bound to.
 */
export type SeenState = Pick<Match, 'currentHandId' | 'handsPlayed' | 'status'>;

/**
 * Sets the status by hand, or closes the match. It runs in a transaction, so it
 * fails offline instead of queuing, and throws `StaleHandError` when the
 * status, the current hand or the hands played changed since the owner saw
 * them. Leaving the joining needs the players `startMatch` needs. Playing needs
 * a current hand whose bids are complete and keep the bid sum rule, as when the
 * owner starts the play. Both throw `InvalidRecordError` otherwise.
 */
export async function setStatus(
  matchId: string,
  status: MatchStatus,
  seen: SeenState,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (
      match.status !== seen.status
      || match.currentHandId !== seen.currentHandId
      || match.handsPlayed !== seen.handsPlayed
    ) {
      throw new StaleHandError('The match changed in the meantime.');
    }

    const changes: DocumentData = { status };

    // Leaving the joining by hand starts the match as `startMatch` does.
    if (
      match.status === MatchStatus.PLAYERS_JOINING
      && status !== MatchStatus.PLAYERS_JOINING
      && status !== MatchStatus.CLOSED
    ) {
      if (activePlayers(match.players).length < MIN_PLAYERS) {
        throw new InvalidRecordError('Not enough players at the table.');
      }
    }

    if (status === MatchStatus.PLAYING && match.status !== MatchStatus.PLAYING) {
      const hand = match.currentHandId
        ? await handIn(transaction, matchId, match.currentHandId)
        : null;

      if (!hand || bidsProblem(hand, match.settings) !== null) {
        throw new InvalidRecordError('The bids are not complete or break the bid sum rule.');
      }

      transaction.update(handRef(matchId, hand.id), { playerTurn: null });
    }

    transaction.update(matchRef(matchId), changes);
  });
}

/**
 * Takes a match closed without any result back to receiving players. A hand
 * that was in progress is discarded. Throws `StaleHandError` when the match is
 * no longer one its owner can reopen, or when that hand is not the one the
 * owner saw, `seenHandId`.
 */
export async function reopenMatch(
  matchId: string,
  seenHandId: Match['currentHandId'],
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    // The security rules check that the user is the owner.
    if (!canReopen(match, match.owner) || match.currentHandId !== seenHandId) {
      throw new StaleHandError('The match can no longer be reopened.');
    }

    if (match.currentHandId) {
      transaction.delete(handRef(matchId, match.currentHandId));
    }

    transaction.update(matchRef(matchId), {
      status: MatchStatus.PLAYERS_JOINING,
      currentHandId: null,
    });
  });
}

/**
 * Deletes a closed match for good, with its hands and its code, in one
 * transaction, so a failure leaves it whole. Throws `StaleHandError` when it is
 * no longer closed, or its hands changed since the owner saw it.
 */
export async function deleteMatch(matchId: string, seen: SeenState): Promise<void> {
  // A transaction can't run a query. From the server, since the device's copy
  // may lack some of the hands.
  const hands = await getDocsFromServer(handsRef(matchId));

  await runTransaction(db, async (transaction) => {
    const { data, match } = await currentMatchStateIn(transaction, matchId);
    const privateCode = await transaction.get(privateCodeRef(matchId));

    // The security rules check that the user is the owner. A match reopened and
    // closed again since then may have a hand the query didn't find: one dealt
    // changes the current hand, and one finished, how many were played.
    if (
      !canDelete(match, match.owner)
      || match.currentHandId !== seen.currentHandId
      || match.handsPlayed !== seen.handsPlayed
    ) {
      throw new StaleHandError('The match can no longer be deleted as it was seen.');
    }

    // One created by an earlier version of the app may still have its code in
    // its public data.
    const code: unknown = privateCode.exists() ? privateCode.data().code : data.code;

    if (typeof code === 'string') {
      transaction.delete(matchCodeRef(code));
    }

    if (privateCode.exists()) {
      transaction.delete(privateCode.ref);
    }

    // No one can list who joined with the code, but every user in the match may
    // have.
    match.players.forEach(({ userId }) => {
      if (userId) {
        transaction.delete(joinRef(matchId, userId));
      }
    });

    hands.docs.forEach((hand) => transaction.delete(hand.ref));
    transaction.delete(matchRef(matchId));
  });
}

const NO_OFFER = { offerId: null, offeredAt: null, offeredTo: null, offeredToName: null };

/**
 * Offers the match to another user, replacing any earlier offer. The match
 * stays the owner's until the user accepts (`acceptOwnershipOffer`). Each offer
 * gets its own id, so an answer acts only on the offer it saw.
 */
export async function offerOwnership(
  matchId: string,
  candidate: { name: string; userId: string },
): Promise<void> {
  const offerId = crypto.randomUUID();

  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (candidate.userId === match.owner) {
      throw new OfferGoneError('The owner cannot offer the match to themselves.');
    }

    transaction.update(matchRef(matchId), {
      offerId,
      offeredAt: serverTimestamp(),
      offeredTo: candidate.userId,
      offeredToName: playerName(candidate.name),
    });
  });
}

/**
 * Whether the offer the user saw is still the match's pending offer, made to
 * them: the same id and the same time, which the security rules stamp on each
 * new offer, so even a reused id doesn't pass for it.
 */
function sameOffer(match: Match, userId: string, seen: OwnershipOffer): boolean {
  const current = match.offer;

  return (
    !!current
    && !!current.madeAt
    && !!seen.madeAt
    && current.id === seen.id
    && current.madeAt.getTime() === seen.madeAt.getTime()
    && current.userId === userId
  );
}

/**
 * Withdraws the offer the owner saw, matched by id and time. Throws
 * `OfferGoneError`, changing nothing, if it was answered or replaced meanwhile,
 * so a stale screen never withdraws a newer offer and never reports one
 * withdrawn.
 */
export async function cancelOwnershipOffer(matchId: string, seen: OwnershipOffer): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (!sameOffer(match, seen.userId, seen)) {
      throw new OfferGoneError();
    }

    transaction.update(matchRef(matchId), NO_OFFER);
  });
}

/**
 * Turns down the offer the user saw. Throws `OfferGoneError`, changing nothing,
 * if it was withdrawn or replaced meanwhile.
 */
export async function declineOwnershipOffer(
  matchId: string,
  userId: string,
  seen: OwnershipOffer,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (!sameOffer(match, userId, seen)) {
      throw new OfferGoneError();
    }

    transaction.update(matchRef(matchId), NO_OFFER);
  });
}

/**
 * The user takes the offer they saw: they become the owner and a member. A
 * former owner who doesn't play leaves `memberIds`, so the match leaves their
 * list. Throws `OfferGoneError` if that offer was withdrawn or replaced
 * meanwhile, even by a new offer to the same user.
 */
export async function acceptOwnershipOffer(
  matchId: string,
  userId: string,
  seen: OwnershipOffer,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (!sameOffer(match, userId, seen)) {
      throw new OfferGoneError();
    }

    const formerOwnerPlays = match.players.some(
      (player) => player.id === match.owner && player.kind === 'user',
    );
    const memberIds = [...new Set([...match.memberIds, userId])].filter(
      (memberId) => formerOwnerPlays || memberId !== match.owner,
    );

    transaction.update(matchRef(matchId), { owner: userId, memberIds, ...NO_OFFER });
  });
}

/**
 * Thrown when an ownership offer can't be made or taken: it was withdrawn or
 * made to someone else meanwhile.
 */
export class OfferGoneError extends Error {
  public constructor(message = 'The match is no longer offered to this user.') {
    super(message);
    this.name = 'OfferGoneError';
  }
}

export interface NewHand {
  cardsPerHand: number;
  index: number;
  leadPlayer: string;
  /**
   * The ids of the players dealt in, in seat order.
   */
  players: string[];
}

/**
 * Thrown when a bid or result is out of range, or breaks the bid sum rule.
 */
export class InvalidRecordError extends Error {
  public constructor(message = 'The record is not valid for this hand.') {
    super(message);
    this.name = 'InvalidRecordError';
  }
}

/**
 * Thrown when a write is based on a hand that is no longer the match's current
 * one, or on records that changed meanwhile.
 */
export class StaleHandError extends Error {
  public constructor(message = 'The hand changed in the meantime.') {
    super(message);
    this.name = 'StaleHandError';
  }
}

/**
 * Thrown when settings are saved once a hand has been dealt, which fixes them.
 */
export class SettingsLockedError extends Error {
  public constructor(message = 'The settings are fixed once a hand has been dealt.') {
    super(message);
    this.name = 'SettingsLockedError';
  }
}

async function currentMatchStateIn(
  transaction: Transaction,
  matchId: string,
): Promise<{ data: DocumentData; match: Match }> {
  const snapshot = await transaction.get(matchRef(matchId));
  const data = snapshot.data() ?? {};

  return { data, match: matchFromDoc(snapshot.id, data) };
}

async function currentMatchDataIn(
  transaction: Transaction,
  matchId: string,
): Promise<DocumentData> {
  const snapshot = await transaction.get(matchRef(matchId));

  return snapshot.data() ?? {};
}

async function currentMatchIn(transaction: Transaction, matchId: string): Promise<Match> {
  const { match } = await currentMatchStateIn(transaction, matchId);

  return match;
}

async function handIn(transaction: Transaction, matchId: string, handId: string): Promise<Hand> {
  const snapshot = await transaction.get(handRef(matchId, handId));

  if (!snapshot.exists()) {
    throw new StaleHandError();
  }

  return handFromDoc(snapshot.id, snapshot.data());
}

/**
 * The match and its hand `handId`, read in the transaction, which must still be
 * the match's current hand.
 */
async function currentHandIn(
  transaction: Transaction,
  matchId: string,
  handId: string,
): Promise<{ hand: Hand; match: Match }> {
  const match = await currentMatchIn(transaction, matchId);

  if (match.currentHandId !== handId) {
    throw new StaleHandError();
  }

  return { match, hand: await handIn(transaction, matchId, handId) };
}

/**
 * Deals a hand and opens its bidding, with the lead player's turn. Fails when a
 * hand is already in progress, or when the deal was prepared from an older view
 * of the match: another hand was closed since (`index`), or the players at the
 * table changed. Two devices can't deal at once, and a late deal can't repeat a
 * hand or deal in someone who left.
 */
export async function startHand(matchId: string, hand: NewHand): Promise<void> {
  const ref = doc(handsRef(matchId));
  const entries: Record<string, HandEntry> = {};

  for (const playerId of hand.players) {
    entries[playerId] = { bid: null, tricksWon: null };
  }

  await runTransaction(db, async (transaction) => {
    const { data, match } = await currentMatchStateIn(transaction, matchId);

    if (seatMoveLive(data)) {
      throw new SeatMoveInProgressError();
    }

    if (match.currentHandId !== null) {
      throw new StaleHandError('A hand is already in progress.');
    }

    const table = activePlayers(match.players).map((player) => player.id);

    if (
      hand.index !== match.handsPlayed
      || table.length !== hand.players.length
      || table.some((playerId, seat) => hand.players[seat] !== playerId)
    ) {
      throw new StaleHandError('The match changed in the meantime.');
    }

    if (
      table.length < MIN_PLAYERS
      || !table.includes(hand.leadPlayer)
      || !Number.isInteger(hand.cardsPerHand)
      || hand.cardsPerHand < 1
      || hand.cardsPerHand > maxCardsPerHand(table.length)
    ) {
      throw new InvalidRecordError('The deal does not fit the players at the table.');
    }

    transaction.set(ref, {
      index: hand.index,
      cardsPerHand: hand.cardsPerHand,
      leadPlayer: hand.leadPlayer,
      playerTurn: hand.leadPlayer,
      players: hand.players,
      entries,
      bidSum: 0,
      createdAt: serverTimestamp(),
      closedAt: null,
    });

    const matchChanges: DocumentData = {
      status: MatchStatus.BIDDING,
      currentHandId: ref.id,
    };

    if (seatMoveId(data) !== null) {
      Object.assign(matchChanges, NO_SEAT_MOVE);
    }

    transaction.update(matchRef(matchId), matchChanges);
  });
}

/**
 * Records a bid. When it is the bid of the player whose turn it is, it must
 * follow the bid sum rule and the turn passes on in the same write; otherwise
 * (the owner recording out of turn) the turn stays where it is. Under
 * `mustEqual`, the bids left that are forced (`forcedBids`) are filled in by
 * the same write, which ends the bidding. The hand's `bidSum`, which the
 * security rules check, is updated with it.
 */
export async function placeBid(
  matchId: string,
  handId: string,
  playerId: string,
  bid: number,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { match, hand } = await currentHandIn(transaction, matchId, handId);

    if (match.status !== MatchStatus.BIDDING) {
      throw new StaleHandError('The bidding is over.');
    }

    const inTurn = hand.playerTurn === playerId || hand.playerTurn === null;

    if (
      !hand.players.includes(playerId)
      || !isValidBid(hand, bid)
      || (inTurn && !allowedBids(hand, match.settings, playerId).includes(bid))
    ) {
      throw new InvalidRecordError();
    }

    const entry = hand.entries[playerId];
    const placed = {
      ...hand,
      entries: { ...hand.entries, [playerId]: { bid, tricksWon: entry?.tricksWon ?? null } },
    };
    // Under `mustEqual`, the bids left that can only take one value are filled
    // in with this one, so those players aren't asked.
    const forced = forcedBids(placed, match.settings);
    const updated = { ...placed, entries: { ...placed.entries } };
    const changes: DocumentData = { [`entries.${playerId}.bid`]: bid };

    for (const [forcedId, forcedBid] of Object.entries(forced)) {
      updated.entries[forcedId] = {
        bid: forcedBid,
        tricksWon: updated.entries[forcedId]?.tricksWon ?? null,
      };
      changes[`entries.${forcedId}.bid`] = forcedBid;
    }

    changes.bidSum = bidSum(updated);

    if (inTurn || Object.keys(forced).length > 0) {
      changes.playerTurn = allBidsPlaced(updated) ? null : nextPlayerTurn(updated, playerId);
    }

    transaction.update(handRef(matchId, handId), changes);
  });
}

/**
 * Gives a player the turn while the hand is in bidding. Their bid, if any, is
 * cleared so they can bid again.
 */
export async function givePlayerTurn(
  matchId: string,
  handId: string,
  playerId: string,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { match, hand } = await currentHandIn(transaction, matchId, handId);

    if (match.status !== MatchStatus.BIDDING) {
      throw new StaleHandError('The bidding is over.');
    }

    transaction.update(handRef(matchId, handId), {
      playerTurn: playerId,
      [`entries.${playerId}.bid`]: null,
      bidSum: bidSum(hand, playerId),
    });
  });
}

/**
 * Ends the bidding. The bids are checked again as stored, so a bid cleared or
 * corrected meanwhile can't start the play with missing bids or bids that break
 * the bid sum rule.
 */
export async function startPlaying(matchId: string, handId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { match, hand } = await currentHandIn(transaction, matchId, handId);

    if (match.status !== MatchStatus.BIDDING || bidsProblem(hand, match.settings) !== null) {
      throw new StaleHandError('The bids changed in the meantime.');
    }

    transaction.update(handRef(matchId, handId), { playerTurn: null });
    transaction.update(matchRef(matchId), { status: MatchStatus.PLAYING });
  });
}

/**
 * Ends the play of the hand and opens the reporting of tricks won. Bound to the
 * hand the owner saw: a late action can't move a newer hand, dealt meanwhile,
 * out of its bidding.
 */
export async function startScoring(matchId: string, handId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { match } = await currentHandIn(transaction, matchId, handId);

    if (match.status !== MatchStatus.PLAYING) {
      throw new StaleHandError('The hand is not being played.');
    }

    transaction.update(matchRef(matchId), { status: MatchStatus.SCORING });
  });
}

/**
 * Records a player's tricks won in the current hand.
 */
export async function reportTricks(
  matchId: string,
  handId: string,
  playerId: string,
  tricksWon: number,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { hand } = await currentHandIn(transaction, matchId, handId);

    if (!hand.players.includes(playerId) || !isValidTricks(hand, tricksWon)) {
      throw new InvalidRecordError();
    }

    transaction.update(handRef(matchId, handId), { [`entries.${playerId}.tricksWon`]: tricksWon });
  });
}

/**
 * The owner's corrections to one hand, current or past: for each player, the
 * fields changed, with the value the owner saw (`from`) and the new one (`to`).
 * Only those fields are written, so corrections to other records made meanwhile
 * stay; a field that changed since the owner saw it fails the whole write.
 */
export type EntryEdits = Record<
  string,
  Partial<Record<keyof HandEntry, { from: null | number; to: null | number }>>
>;

/**
 * The fields that differ between the records the owner opened (`before`) and
 * the ones they saved (`after`).
 */
export function entryEdits(
  before: Readonly<Record<string, HandEntry>>,
  after: Readonly<Record<string, HandEntry>>,
): EntryEdits {
  const edits: EntryEdits = {};

  for (const [playerId, entry] of Object.entries(after)) {
    const original = before[playerId] ?? { bid: null, tricksWon: null };

    for (const field of ['bid', 'tricksWon'] as const) {
      if (entry[field] !== original[field]) {
        edits[playerId] = {
          ...edits[playerId],
          [field]: { from: original[field], to: entry[field] },
        };
      }
    }
  }

  return edits;
}

/**
 * Saves the owner's corrections to a hand in one write. The hand is read again
 * in a transaction and checked as it will be stored: every record in range and,
 * for a closed hand, every bid and result present and the tricks adding up, so
 * the scoreboard never counts a broken hand.
 */
export async function correctEntries(
  matchId: string,
  handId: string,
  edits: EntryEdits,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const hand = await handIn(transaction, matchId, handId);
    const corrected = { ...hand, entries: { ...hand.entries } };
    const changes: DocumentData = {};

    for (const [playerId, fields] of Object.entries(edits)) {
      const stored = hand.entries[playerId];

      if (!hand.players.includes(playerId) || !stored) {
        throw new InvalidRecordError();
      }

      const entry = { ...stored };

      for (const [field, edit] of Object.entries(fields) as Array<
        [keyof HandEntry, { from: null | number; to: null | number }]
      >) {
        if (stored[field] !== edit.from) {
          throw new StaleHandError('The record changed in the meantime.');
        }

        entry[field] = edit.to;
        changes[`entries.${playerId}.${field}`] = edit.to;
      }

      if (
        (entry.bid !== null && !isValidBid(hand, entry.bid))
        || (entry.tricksWon !== null && !isValidTricks(hand, entry.tricksWon))
      ) {
        throw new InvalidRecordError();
      }

      corrected.entries[playerId] = entry;
    }

    if (
      hand.closedAt !== null
      && (!allBidsPlaced(corrected) || scoringProblem(corrected) !== null)
    ) {
      throw new InvalidRecordError('A closed hand needs every bid and result, adding up.');
    }

    changes.bidSum = bidSum(corrected);
    transaction.update(handRef(matchId, handId), changes);
  });
}

/**
 * Sets the trump color of the hand in progress, in any of its phases, or clears
 * it with `null`. Bound to the hand the owner saw, so a late choice can't reach
 * the next one.
 */
export async function setTrumpColor(
  matchId: string,
  handId: string,
  trumpColor: DeckColor | null,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    await currentHandIn(transaction, matchId, handId);
    transaction.update(handRef(matchId, handId), { trumpColor });
  });
}

/**
 * Closes the current hand, so it counts on the scoreboard, and moves the match
 * on to the next deal. Only the owner ends the match, by closing it: there is
 * no automatic last hand (docs/decisions.md#d13-answers-to-open-questions).
 */
export async function closeHand(matchId: string, handId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const { match, hand } = await currentHandIn(transaction, matchId, handId);

    if (
      match.status !== MatchStatus.SCORING
      || !allBidsPlaced(hand)
      || scoringProblem(hand) !== null
    ) {
      throw new StaleHandError('The hand results changed in the meantime.');
    }

    transaction.update(handRef(matchId, handId), {
      closedAt: serverTimestamp(),
      playerTurn: null,
    });
    transaction.update(matchRef(matchId), {
      status: MatchStatus.AWAITING,
      currentHandId: null,
      handsPlayed: increment(1),
    });
  });
}

/**
 * Discards the hand in progress, for a hand dealt by mistake.
 */
export async function cancelHand(matchId: string, handId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    await currentHandIn(transaction, matchId, handId);
    transaction.delete(handRef(matchId, handId));
    transaction.update(matchRef(matchId), { status: MatchStatus.AWAITING, currentHandId: null });
  });
}

/**
 * Closes the joining phase: the match is in progress. The players are read in
 * the transaction, so a player who joined at the last moment counts.
 */
export async function startMatch(matchId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (match.status !== MatchStatus.PLAYERS_JOINING) {
      throw new StaleHandError('The match has already started.');
    }

    if (activePlayers(match.players).length < MIN_PLAYERS) {
      throw new StaleHandError('Not enough players at the table.');
    }

    transaction.update(matchRef(matchId), { status: MatchStatus.AWAITING });
  });
}
