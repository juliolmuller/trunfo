import { type DocumentData, Timestamp } from 'firebase/firestore';

import { defaultSettings, isValidZeroBidPoints } from '~/domain/settings';
import {
  BidSumRule,
  type Hand,
  type HandEntry,
  type Match,
  MATCH_STATUSES,
  type MatchPlayer,
  type MatchSettings,
  MatchStatus,
} from '~/domain/types';

/**
 * Converts between Firestore documents and domain entities.
 *
 * Matches/{matchId}: name, owner, createdBy, createdAt, status, settings,
 * players: { [playerId]: player }, memberIds, currentHandId, handsPlayed,
 * activePlayerIds, lastSeat, offerId, offeredAt, offeredTo, offeredToName
 * matches/{matchId}/hands/{handId}: index, cardsPerHand, leadPlayer,
 * playerTurn, players, entries: { [playerId]: { bid, tricksWon } }, bidSum,
 * createdAt, closedAt. `bidSum` is kept for the security rules only; the app
 * adds up the bids from `entries`.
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
    lateJoinStartingScore:
      toNumberOrNull(data.lateJoinStartingScore) ?? fallback.lateJoinStartingScore,
  };
}

/**
 * Google's profile photo host, the only one the security rules accept, so a
 * public scoreboard never makes its viewers load an image from elsewhere.
 */
const PHOTO_URL = /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/.+$/;

/**
 * The user's profile photo, if it comes from Google's photo host. Applied when
 * a player is written and again when one is read, so the app never loads a
 * photo from another host, whatever a stored record holds.
 */
export function storedPhotoURL(photoURL: null | string): null | string {
  return photoURL && photoURL.length <= 2048 && PHOTO_URL.test(photoURL) ? photoURL : null;
}

function toPlayer(id: string, value: DocumentData, active: boolean): MatchPlayer {
  return {
    id,
    kind: value.kind === 'user' ? 'user' : 'guest',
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
    joinedAt,
  };
}
