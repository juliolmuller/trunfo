import { type Match, MatchStatus } from './types';

/**
 * The statuses of a match any signed-in user can find and follow
 * (docs/decisions.md#d38-signed-in-users-can-follow-any-match-in-progress). The
 * security rules list matches in these only.
 */
export const FOLLOWABLE_STATUSES: readonly MatchStatus[] = [
  MatchStatus.AWAITING,
  MatchStatus.BIDDING,
  MatchStatus.PLAYING,
  MatchStatus.SCORING,
];

/**
 * Which of `matches` to offer a user to follow, newest first: the ones in
 * progress that are not in their own list, as a member or by a pending offer.
 */
export function matchesToFollow(matches: readonly Match[], userId: string): Match[] {
  return matches
    .filter(
      (match) =>
        FOLLOWABLE_STATUSES.includes(match.status)
        && !match.memberIds.includes(userId)
        && match.offer?.userId !== userId,
    )
    .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime());
}
