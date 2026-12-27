import { type DocumentData, Timestamp } from 'firebase/firestore';

import { isAllowedPhotoURL, profileName } from '~/domain/profile';
import { defaultSettings, isValidZeroBidPoints } from '~/domain/settings';
import { isDeckColor } from '~/domain/trumpColor';
import {
  BidSumRule,
  type Hand,
  type HandEntry,
  type Match,
  MATCH_STATUSES,
  type MatchPlayer,
  type MatchSettings,
  MatchStatus,
  type Profile,
} from '~/domain/types';

/**
 * Converts between Firestore documents and domain entities.
 *
 * Matches/{matchId}: name, code, owner, createdBy, createdAt, status, settings,
 * players: { [playerId]: player }, memberIds, currentHandId, handsPlayed,
 * activePlayerIds, lastSeat, offerId, offeredAt, offeredTo, offeredToName,
 * seatMove, seatMoveAt (a move saved in hops holding the table, renewed by each
 * hop and cleared by its holder with a fresh stamp; D19)
 * matches/{matchId}/hands/{handId}: index, cardsPerHand, leadPlayer,
 * playerTurn, players, entries: { [playerId]: { bid, tricksWon } }, bidSum,
 * trumpColor (missing from hands stored before it existed), createdAt,
 * closedAt. `bidSum` is kept for the security rules only; the app adds up the
 * bids from `entries`. users/{userId}: name, photoURL, updatedAt, the user's
 * public profile. matchCodes/{code}: matchId, the match a code opens.
 * matches/{matchId}/private/code: code, which only the owner and the players at
 * the table read; matches created before it have the code in the match, until
 * their owner opens them. matches/{matchId}/joins/{userId}: code, the one a
 * user joined with, joinedAt, for the security rules only (D41).
 */

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  return value instanceof Date ? value : null;
}

function toNumberOrNull(value: unknown): null | number {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toSettings(value: unknown): MatchSettings {
  const fallback = defaultSettings();
  const data = (value ?? {}) as Partial<MatchSettings>;
  const rules: string[] = Object.values(BidSumRule);

  return {
    zeroBidScores:
      typeof data.zeroBidScores === 'boolean' ? data.zeroBidScores : fallback.zeroBidScores,
    zeroBidPoints:
      typeof data.zeroBidPoints === 'number' && isValidZeroBidPoints(data.zeroBidPoints)
        ? data.zeroBidPoints
        : fallback.zeroBidPoints,
    bidSumRule: rules.includes(data.bidSumRule as string)
      ? (data.bidSumRule as BidSumRule)
      : fallback.bidSumRule,
  };
}

/**
 * The user's photo, if it is one the security rules accept: from Google's
 * profile photo host or a generated avatar (isAllowedPhotoURL). Applied when a
 * player or profile is written and again when one is read, so the app never
 * loads a photo from another host, whatever a stored record holds.
 */
export function storedPhotoURL(photoURL: null | string): null | string {
  return photoURL && isAllowedPhotoURL(photoURL) ? photoURL : null;
}

function toPlayer(id: string, value: DocumentData, active: boolean): MatchPlayer {
  return {
    id,
    kind: value.kind === 'user' ? 'user' : 'guest',
    lateJoiner: value.lateJoiner === true,
    name: String(value.name ?? ''),
    userId: typeof value.userId === 'string' ? value.userId : null,
    photoURL: typeof value.photoURL === 'string' ? storedPhotoURL(value.photoURL) : null,
    seat: toNumberOrNull(value.seat) ?? 0,
    startingScore: toNumberOrNull(value.startingScore) ?? 0,
    // A just-written player has no server timestamp yet.
    joinedAt: toDate(value.joinedAt) ?? new Date(),
    active,
  };
}

function wholeNumberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fallback;
}

export function matchFromDoc(id: string, data: DocumentData): Match {
  const activeIds: unknown[] = Array.isArray(data.activePlayerIds) ? data.activePlayerIds : [];
  const players = Object.entries((data.players ?? {}) as Record<string, DocumentData>)
    .map(([playerId, player]) => toPlayer(playerId, player, activeIds.includes(playerId)))
    .sort((first, second) => first.seat - second.seat);

  const highestSeat = players.reduce((highest, player) => Math.max(highest, player.seat), 0);

  return {
    id,
    name: String(data.name ?? ''),
    owner: String(data.owner ?? ''),
    createdBy: String(data.createdBy ?? ''),
    createdAt: toDate(data.createdAt) ?? new Date(),
    status: MATCH_STATUSES.includes(data.status)
      ? (data.status as MatchStatus)
      : MatchStatus.AWAITING,
    settings: toSettings(data.settings),
    players,
    memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
    offer:
      typeof data.offeredTo === 'string' && data.offeredTo
        ? {
            id: String(data.offerId ?? ''),
            madeAt: toDate(data.offeredAt),
            userId: data.offeredTo,
            name: String(data.offeredToName ?? ''),
          }
        : null,
    currentHandId: typeof data.currentHandId === 'string' ? data.currentHandId : null,
    handsPlayed:
      typeof data.handsPlayed === 'number'
      && Number.isInteger(data.handsPlayed)
      && data.handsPlayed > 0
        ? data.handsPlayed
        : 0,
    lastSeat: wholeNumberOr(data.lastSeat, highestSeat),
  };
}

export function handFromDoc(id: string, data: DocumentData): Hand {
  const entries: Record<string, HandEntry> = {};

  for (const [playerId, entry] of Object.entries(
    (data.entries ?? {}) as Record<string, DocumentData>,
  )) {
    entries[playerId] = {
      bid: toNumberOrNull(entry.bid),
      tricksWon: toNumberOrNull(entry.tricksWon),
    };
  }

  return {
    id,
    index: toNumberOrNull(data.index) ?? 0,
    cardsPerHand: toNumberOrNull(data.cardsPerHand) ?? 1,
    leadPlayer: String(data.leadPlayer ?? ''),
    playerTurn: typeof data.playerTurn === 'string' ? data.playerTurn : null,
    players: Array.isArray(data.players) ? data.players.map(String) : Object.keys(entries),
    entries,
    trumpColor: isDeckColor(data.trumpColor) ? data.trumpColor : null,
    createdAt: toDate(data.createdAt) ?? new Date(),
    closedAt: toDate(data.closedAt),
  };
}

/**
 * The stored form of a player: everything but the id, which is its key, and
 * whether they are at the table, which the match's `activePlayerIds` says.
 */
export function playerToDoc(
  player: Omit<MatchPlayer, 'active' | 'id' | 'joinedAt'>,
  joinedAt: unknown,
): DocumentData {
  return {
    kind: player.kind,
    name: player.name,
    userId: player.userId,
    photoURL: player.photoURL,
    seat: player.seat,
    startingScore: player.startingScore,
    lateJoiner: player.lateJoiner,
    joinedAt,
  };
}

/**
 * A stored profile (users/{userId}: name, photoURL, updatedAt), or `null` when
 * it is missing or its name is unusable, so the account's own name is shown.
 */
export function profileFromDoc(data: DocumentData | undefined): null | Profile {
  const name = typeof data?.name === 'string' ? profileName(data.name) : '';

  if (!name) {
    return null;
  }

  return {
    name,
    photoURL: typeof data?.photoURL === 'string' ? storedPhotoURL(data.photoURL) : null,
  };
}
