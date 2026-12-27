/**
 * Domain entities, named after the glossary (docs/glossary.md). Pure data: no
 * Firebase types, no React.
 */

export const MatchStatus = {
  PLAYERS_JOINING: 'players joining',
  AWAITING: 'awaiting',
  BIDDING: 'bidding',
  PLAYING: 'playing',
  SCORING: 'scoring',
  CLOSED: 'closed',
} as const;

export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

export const MATCH_STATUSES: readonly MatchStatus[] = Object.values(MatchStatus);

export const BidSumRule = {
  FREE: 'free',
  MUST_EQUAL: 'mustEqual',
  MUST_NOT_EQUAL: 'mustNotEqual',
} as const;

export type BidSumRule = (typeof BidSumRule)[keyof typeof BidSumRule];

/**
 * The four colors of the Elfer Raus deck the family plays Trunfo with.
 */
export const DECK_COLORS = ['red', 'green', 'yellow', 'blue'] as const;
export type DeckColor = (typeof DECK_COLORS)[number];

export type PlayerKind = 'guest' | 'user';

export interface MatchSettings {
  bidSumRule: BidSumRule;
  /**
   * The points for a hit zero bid, used when `zeroBidScores` is on.
   */
  zeroBidPoints: number;
  zeroBidScores: boolean;
}

export interface MatchPlayer {
  /**
   * `false` once the player left the match. Their past hands still count.
   */
  active: boolean;
  id: string;
  joinedAt: Date;
  kind: PlayerKind;
  /**
   * Whether the player joined after the first hand was closed. Only a late
   * joiner's `startingScore` can be changed, by the owner.
   */
  lateJoiner: boolean;
  name: string;
  photoURL: null | string;
  /**
   * Position at the table, from 1. Bidding goes clockwise in seat order.
   */
  seat: number;
  startingScore: number;
  /**
   * Set for `user` players only. For them, `id === userId`.
   */
  userId: null | string;
}

export interface Match {
  createdAt: Date;
  createdBy: string;
  currentHandId: null | string;
  /**
   * How many hands were closed. A player who joins once it is above 0 is a late
   * joiner.
   */
  handsPlayed: number;
  id: string;
  /**
   * The highest seat ever given. The next player to join takes the seat after
   * it, so two players never share a seat.
   */
  lastSeat: number;
  /**
   * The user ids of the owner and of every `user` player.
   */
  memberIds: string[];
  name: string;
  /**
   * The pending ownership offer, if any: the user the owner offered the match
   * to, who becomes its owner on accepting.
   */
  offer: null | OwnershipOffer;
  owner: string;
  /**
   * Every player who ever took part, sorted by seat.
   */
  players: MatchPlayer[];
  settings: MatchSettings;
  status: MatchStatus;
}

export interface OwnershipOffer {
  /**
   * Tells this offer from any made before or after it, so an answer acts only
   * on the offer it saw.
   */
  id: string;
  /**
   * When the offer was made, by the server's clock: `null` while the write that
   * makes it is still pending. With `id`, it tells this offer from any other.
   */
  madeAt: Date | null;
  /**
   * The name the owner picked them by, as their player record had it.
   */
  name: string;
  userId: string;
}

/**
 * One player's record in a hand: `a` and `g` in the rules. `null` until
 * submitted.
 */
export interface HandEntry {
  bid: null | number;
  tricksWon: null | number;
}

export interface Hand {
  cardsPerHand: number;
  closedAt: Date | null;
  createdAt: Date;
  entries: Record<string, HandEntry>;
  id: string;
  /**
   * 0 for the first hand of the match.
   */
  index: number;
  leadPlayer: string;
  /**
   * The ids of the players dealt into this hand, in seat order.
   */
  players: string[];
  playerTurn: null | string;
  /**
   * The trump color of the hand, or `null` while the owner hasn't set one. It
   * is only information for the table: nothing in the match depends on it.
   */
  trumpColor: DeckColor | null;
}

/**
 * A signed-in user, as the app shows them: their public profile when they set
 * one, otherwise what their sign-in account says.
 */
export interface User {
  /**
   * The photo of the sign-in account, offered back when they edit their
   * profile.
   */
  accountPhotoURL: null | string;
  id: string;
  name: string;
  photoURL: null | string;
}

/**
 * The name and photo a user chose to show in matches, stored apart from their
 * sign-in account (docs/decisions.md#d18-users-edit-their-public-profile).
 */
export interface Profile {
  name: string;
  /**
   * `null` shows no photo, only the player's initials.
   */
  photoURL: null | string;
}
