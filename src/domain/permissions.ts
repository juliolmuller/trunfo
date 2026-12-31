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

/**
 * Whether the match is under way, and so needs its owner to run it: from its
 * start until it is closed, also while it receives players between hands. Back
 * to receiving them before the first hand, it is the same as one that never
 * started: there is nothing to run yet.
 */
export function isInProgress(
  match: Pick<Match, 'currentHandId' | 'handsPlayed' | 'status'>,
): boolean {
  return (
    !isClosed(match)
    && (match.status !== MatchStatus.PLAYERS_JOINING
      || match.handsPlayed > 0
      || match.currentHandId !== null)
  );
}

/**
 * Whether the user takes part in the match: its owner, playing or not, and the
 * players at the table. Everyone else, a player who left included, only follows
 * it.
 */
export function isAtTable(
  match: Pick<Match, 'owner' | 'players'>,
  userId: null | string | undefined,
): boolean {
  return isOwner(match, userId) || !!playerOfUser(match, userId)?.active;
}

/**
 * Whether the user may have the match open in only one place at a time: whoever
 * takes part in it, while there is something left to do
 * (docs/decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time).
 */
export function needsSingleInstance(
  match: Pick<Match, 'owner' | 'players' | 'status'>,
  userId: null | string | undefined,
): boolean {
  return isAtTable(match, userId) && !isClosed(match);
}

/**
 * Whether the user sees what goes on at the table right now. Who only follows
 * the match sees the players joining, the bids and the end of it, but neither
 * the wait between hands nor the results as they come in
 * (docs/decisions.md#d43-who-only-follows-a-match-sees-less-of-the-table).
 */
export function canSeeTable(
  match: Pick<Match, 'owner' | 'players' | 'status'>,
  hand: Hand | null,
  userId: null | string | undefined,
): boolean {
  if (isAtTable(match, userId)) {
    return true;
  }

  switch (match.status) {
    case MatchStatus.BIDDING:
    case MatchStatus.PLAYING:
      // Without the hand, there are no bids to show yet.
      return hand !== null;
    case MatchStatus.CLOSED:
    case MatchStatus.PLAYERS_JOINING:
      return true;
    default:
      return false;
  }
}

/**
 * Whether the user may see the code people join the match with, also in its QR
 * code: the owner and the players at the table.
 */
export function canSeeMatchCode(
  match: Pick<Match, 'owner' | 'players'>,
  userId: null | string | undefined,
): boolean {
  return isAtTable(match, userId);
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
 * Whether the user may delete the match, with everything in it: the owner, once
 * it is closed (docs/decisions.md#d51-the-owner-can-delete-a-closed-match).
 */
export function canDelete(
  match: Pick<Match, 'owner' | 'status'>,
  userId: null | string | undefined,
): boolean {
  return isOwner(match, userId) && isClosed(match);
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
