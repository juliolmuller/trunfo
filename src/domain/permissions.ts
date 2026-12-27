import { hasBid } from './bidding';
import { canBringBackPlayers, playerOfUser } from './players';
import { hasReported } from './reporting';
import { type Hand, type Match, MatchStatus } from './types';

/**
 * Who may do what, as listed in docs/requirements.md#access. The UI uses these
 * to show or hide actions; the Firestore security rules enforce the same
 * rules.
 */

export function isOwner(match: Pick<Match, 'owner'>, userId: null | string | undefined): boolean {
  return !!userId && match.owner === userId;
}

export function isClosed(match: Pick<Match, 'status'>): boolean {
  return match.status === MatchStatus.CLOSED;
}

export function canJoin(
  match: Pick<Match, 'currentHandId' | 'players' | 'status'>,
  userId: null | string | undefined,
): boolean {
  const player = playerOfUser(match, userId);

  if (!userId || player?.active) {
    return false;
  }

  // A user removed earlier may come back on their own, between hands
  // (docs/rules.md#players-leaving).
  return player ? canBringBackPlayers(match) : match.status === MatchStatus.PLAYERS_JOINING;
}

/**
 * Whether the user may submit a bid for `playerId` right now, on their own.
 */
export function canPlaceOwnBid(
  match: Pick<Match, 'currentHandId' | 'players' | 'status'>,
  hand: Pick<Hand, 'entries' | 'id' | 'playerTurn'>,
  userId: null | string | undefined,
): boolean {
  const player = playerOfUser(match, userId);

  return (
    !!player
    && player.active
    && match.status === MatchStatus.BIDDING
    && match.currentHandId === hand.id
    && hand.playerTurn === player.id
    && !hasBid(hand, player.id)
  );
}

/**
 * Whether the user may report their own tricks won right now.
 */
export function canReportOwnTricks(
  match: Pick<Match, 'currentHandId' | 'players' | 'status'>,
  hand: Pick<Hand, 'entries' | 'id' | 'players'>,
  userId: null | string | undefined,
): boolean {
  const player = playerOfUser(match, userId);

  return (
    !!player
    && player.active
    && match.status === MatchStatus.SCORING
    && match.currentHandId === hand.id
    && hand.players.includes(player.id)
    && !hasReported(hand, player.id)
  );
}

/**
 * Whether any hand was closed, so the match has results to show.
 */
export function hasResults(match: Pick<Match, 'handsPlayed'>): boolean {
  return match.handsPlayed > 0;
}

/**
 * Whether the user may reopen the match: the owner, once it was closed without
 * any result, most likely by mistake
 * (docs/decisions.md#d39-a-match-closed-without-results-can-be-reopened).
 */
export function canReopen(
  match: Pick<Match, 'handsPlayed' | 'owner' | 'status'>,
  userId: null | string | undefined,
): boolean {
  return isOwner(match, userId) && isClosed(match) && !hasResults(match);
}

/**
 * Whether the user may change records, players and status: the owner, while the
 * match is not closed.
 */
export function canManage(
  match: Pick<Match, 'owner' | 'status'>,
  userId: null | string | undefined,
): boolean {
  return isOwner(match, userId) && !isClosed(match);
}
