import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  type DocumentData,
  type FirestoreError,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Transaction,
  updateDoc,
  where,
} from 'firebase/firestore';

import { nextPlayerTurn } from '~/domain/bidding';
import { hasRoomForPlayer, joiningScore } from '~/domain/players';
import { scoringProblem } from '~/domain/reporting';
import { MAX_PLAYERS } from '~/domain/settings';
import {
  type Hand,
  type HandEntry,
  type Match,
  type MatchPlayer,
  type MatchSettings,
  MatchStatus,
  type User,
} from '~/domain/types';

import { handFromDoc, matchFromDoc, playerToDoc } from './converters';
import { db } from './firebase';

/**
 * Reads and writes matches. Writes touch only the fields that change, and a
 * transition that changes several fields is written in one transaction, which
 * also checks that it still applies to the current hand.
 */

type Unsubscribe = () => void;

const matchesRef = () => collection(db, 'matches');
const matchRef = (matchId: string) => doc(db, 'matches', matchId);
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

function userPlayerDoc(user: User, seat: number, startingScore: number): DocumentData {
  return playerToDoc(
    {
      kind: 'user',
      name: user.name,
      userId: user.id,
      photoURL: user.photoURL,
      seat,
      startingScore,
      active: true,
    },
    serverTimestamp(),
  );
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

  await setDoc(ref, {
    name: name.trim(),
    owner: owner.id,
    createdBy: owner.id,
    createdAt: serverTimestamp(),
    status: MatchStatus.PLAYERS_JOINING,
    settings,
    players: ownerPlays ? { [owner.id]: userPlayerDoc(owner, 1, 0) } : {},
    memberIds: [owner.id],
    currentHandId: null,
    handsPlayed: 0,
    activePlayerCount: ownerPlays ? 1 : 0,
    lastSeat: ownerPlays ? 1 : 0,
  });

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
 */
async function addPlayerInTransaction(
  matchId: string,
  build: (seat: number, match: Match) => DocumentData,
  playerId: string,
  memberId?: string,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(matchRef(matchId));
    const match = matchFromDoc(snapshot.id, snapshot.data() ?? {});

    if (!hasRoomForPlayer(match)) {
      throw new MatchFullError();
    }

    const seat = match.lastSeat + 1;
    const changes: DocumentData = {
      [`players.${playerId}`]: build(seat, match),
      activePlayerCount: increment(1),
      lastSeat: seat,
    };

    if (memberId) {
      changes.memberIds = arrayUnion(memberId);
    }

    transaction.update(matchRef(matchId), changes);
  });
}

/**
 * Adds the signed-in user as a player, with the starting score the security
 * rules require, read from the match as it is now.
 */
export async function joinMatch(match: Match, user: User): Promise<void> {
  await addPlayerInTransaction(
    match.id,
    (seat, current) => userPlayerDoc(user, seat, joiningScore(current)),
    user.id,
    user.id,
  );
}

export async function addGuest(match: Match, name: string, startingScore: number): Promise<void> {
  const id = doc(collection(db, 'ids')).id;

  await addPlayerInTransaction(
    match.id,
    (seat) =>
      playerToDoc(
        {
          kind: 'guest',
          name: name.trim(),
          userId: null,
          photoURL: null,
          seat,
          startingScore,
          active: true,
        },
        serverTimestamp(),
      ),
    id,
  );
}

export async function renamePlayer(matchId: string, playerId: string, name: string): Promise<void> {
  await updateDoc(matchRef(matchId), { [`players.${playerId}.name`]: name.trim() });
}

/**
 * Removes a player. One who was already dealt into a hand stays on the
 * scoreboard, marked as having left, so past hands still add up. The player is
 * read again in a transaction, so two removals at once count them only once.
 */
export async function removePlayer(
  match: Match,
  player: MatchPlayer,
  wasDealtIn: boolean,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(matchRef(match.id));
    const current = matchFromDoc(snapshot.id, snapshot.data() ?? {});
    const stored = current.players.find((candidate) => candidate.id === player.id);

    if (!stored || (wasDealtIn && !stored.active)) {
      return;
    }

    const changes: DocumentData = wasDealtIn
      ? { [`players.${stored.id}.active`]: false }
      : { [`players.${stored.id}`]: deleteField() };

    if (stored.active) {
      changes.activePlayerCount = increment(-1);
    }

    if (!wasDealtIn && stored.userId && stored.userId !== current.owner) {
      changes.memberIds = arrayRemove(stored.userId);
    }

    transaction.update(matchRef(match.id), changes);
  });
}

/**
 * Brings back a player who left, if the table has room for them.
 */
export async function rejoinPlayer(matchId: string, playerId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(matchRef(matchId));
    const match = matchFromDoc(snapshot.id, snapshot.data() ?? {});
    const player = match.players.find((candidate) => candidate.id === playerId);

    if (!player || player.active) {
      return;
    }

    if (!hasRoomForPlayer(match)) {
      throw new MatchFullError();
    }

    transaction.update(matchRef(matchId), {
      [`players.${playerId}.active`]: true,
      activePlayerCount: increment(1),
    });
  });
}

/**
 * Saves the seats of every player, after the owner reorders the table.
 */
export async function saveSeats(matchId: string, players: readonly MatchPlayer[]): Promise<void> {
  const changes: DocumentData = {};

  for (const player of players) {
    changes[`players.${player.id}.seat`] = player.seat;
  }

  await updateDoc(matchRef(matchId), changes);
}

export async function updateMatchDetails(
  matchId: string,
  details: Partial<{ name: string; settings: MatchSettings }>,
): Promise<void> {
  await updateDoc(matchRef(matchId), details);
}

export async function setStatus(matchId: string, status: MatchStatus): Promise<void> {
  await updateDoc(matchRef(matchId), { status });
}

export async function transferOwnership(matchId: string, newOwnerId: string): Promise<void> {
  await updateDoc(matchRef(matchId), { owner: newOwnerId });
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
 * Thrown when a write is based on a hand that is no longer the match's current
 * one, or on records that changed meanwhile.
 */
export class StaleHandError extends Error {
  public constructor(message = 'The hand changed in the meantime.') {
    super(message);
    this.name = 'StaleHandError';
  }
}

async function currentMatchIn(transaction: Transaction, matchId: string): Promise<Match> {
  const snapshot = await transaction.get(matchRef(matchId));

  return matchFromDoc(snapshot.id, snapshot.data() ?? {});
}

async function currentHandIn(
  transaction: Transaction,
  matchId: string,
  handId: string,
): Promise<Hand> {
  const match = await currentMatchIn(transaction, matchId);

  if (match.currentHandId !== handId) {
    throw new StaleHandError();
  }

  const snapshot = await transaction.get(handRef(matchId, handId));

  if (!snapshot.exists()) {
    throw new StaleHandError();
  }

  return handFromDoc(snapshot.id, snapshot.data());
}

/**
 * Deals a hand and opens its bidding, with the lead player's turn. Fails when a
 * hand is already in progress, so two devices can't deal at once.
 */
export async function startHand(matchId: string, hand: NewHand): Promise<void> {
  const ref = doc(handsRef(matchId));
  const entries: Record<string, HandEntry> = {};

  for (const playerId of hand.players) {
    entries[playerId] = { bid: null, tricksWon: null };
  }

  await runTransaction(db, async (transaction) => {
    const match = await currentMatchIn(transaction, matchId);

    if (match.currentHandId !== null) {
      throw new StaleHandError('A hand is already in progress.');
    }

    transaction.set(ref, {
      index: hand.index,
      cardsPerHand: hand.cardsPerHand,
      leadPlayer: hand.leadPlayer,
      playerTurn: hand.leadPlayer,
      players: hand.players,
      entries,
      createdAt: serverTimestamp(),
      closedAt: null,
    });
    transaction.update(matchRef(matchId), { status: MatchStatus.BIDDING, currentHandId: ref.id });
  });
}

/**
 * Records a bid. When it is the bid of the player whose turn it is, the turn
 * passes on in the same write; otherwise (the owner recording out of turn) the
 * turn stays where it is.
 */
export async function placeBid(
  matchId: string,
  handId: string,
  playerId: string,
  bid: number,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const hand = await currentHandIn(transaction, matchId, handId);
    const changes: DocumentData = { [`entries.${playerId}.bid`]: bid };

    if (hand.playerTurn === playerId || hand.playerTurn === null) {
      const entry = hand.entries[playerId];
      const updated = {
        ...hand,
        entries: { ...hand.entries, [playerId]: { bid, tricksWon: entry?.tricksWon ?? null } },
      };

      changes.playerTurn = nextPlayerTurn(updated, playerId);
    }

    transaction.update(handRef(matchId, handId), changes);
  });
}

/**
 * Gives a player the turn. Their bid, if any, is cleared so they can bid again.
 */
export async function givePlayerTurn(
  matchId: string,
  handId: string,
  playerId: string,
): Promise<void> {
  await updateDoc(handRef(matchId, handId), {
    playerTurn: playerId,
    [`entries.${playerId}.bid`]: null,
  });
}

export async function startPlaying(matchId: string, handId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    await currentHandIn(transaction, matchId, handId);
    transaction.update(handRef(matchId, handId), { playerTurn: null });
    transaction.update(matchRef(matchId), { status: MatchStatus.PLAYING });
  });
}

export async function reportTricks(
  matchId: string,
  handId: string,
  playerId: string,
  tricksWon: null | number,
): Promise<void> {
  await updateDoc(handRef(matchId, handId), { [`entries.${playerId}.tricksWon`]: tricksWon });
}

/**
 * The owner's correction of records in a hand, current or past, in one write.
 */
export async function correctEntries(
  matchId: string,
  handId: string,
  entries: Record<string, HandEntry>,
): Promise<void> {
  const changes: DocumentData = {};

  for (const [playerId, entry] of Object.entries(entries)) {
    changes[`entries.${playerId}`] = { bid: entry.bid, tricksWon: entry.tricksWon };
  }

  await updateDoc(handRef(matchId, handId), changes);
}

/**
 * Closes the current hand, so it counts on the scoreboard, and moves the match
 * on. The records are checked again as stored, so a correction made meanwhile
 * can't close the hand with incomplete or inconsistent results.
 */
export async function closeHand(
  matchId: string,
  handId: string,
  nextStatus: MatchStatus,
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const hand = await currentHandIn(transaction, matchId, handId);

    if (scoringProblem(hand) !== null) {
      throw new StaleHandError('The hand results changed in the meantime.');
    }

    transaction.update(handRef(matchId, handId), {
      closedAt: serverTimestamp(),
      playerTurn: null,
    });
    transaction.update(matchRef(matchId), {
      status: nextStatus,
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
 * Closes the joining phase: the match is in progress and the automatic cards
 * sequence is fixed.
 */
export async function startMatch(matchId: string, settings: MatchSettings): Promise<void> {
  await updateDoc(matchRef(matchId), { status: MatchStatus.AWAITING, settings });
}
