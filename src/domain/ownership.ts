import { type Match } from './types';

/**
 * A user the owner can offer a match to.
 */
export interface OwnershipCandidate {
  name: string;
  userId: string;
}

/**
 * The users the owner can offer `match` to: every `user` player of the matches
 * in the owner's list, active or not, other than the owner
 * (docs/decisions.md#d13-answers-to-open-questions). Each comes once, with the
 * name from the first match listing them, so the newest when `matches` is
 * newest first; sorted by name.
 */
export function ownershipCandidates(
  matches: ReadonlyArray<Pick<Match, 'players'>>,
  owner: string,
): OwnershipCandidate[] {
  const candidates = new Map<string, OwnershipCandidate>();

  for (const match of matches) {
    for (const player of match.players) {
      if (player.kind === 'user' && player.userId && player.userId !== owner) {
        if (!candidates.has(player.userId)) {
          candidates.set(player.userId, { userId: player.userId, name: player.name });
        }
      }
    }
  }

  return [...candidates.values()].sort(
    (first, second) =>
      first.name.localeCompare(second.name, 'pt-BR') || first.userId.localeCompare(second.userId),
  );
}

/**
 * Whether the match is offered to the user, who can then accept or decline it.
 */
export function isOfferedTo(
  match: Pick<Match, 'offer'>,
  userId: null | string | undefined,
): boolean {
  return !!userId && match.offer?.userId === userId;
}
