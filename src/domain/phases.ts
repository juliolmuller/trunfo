import { type Match, MatchStatus } from './types';

/**
 * The phase the owner can take the hand in progress back to, after moving it on
 * by mistake, or `null` when there is none
 * (docs/decisions.md#d40-setting-the-status-by-hand-is-a-development-tool).
 */
export function previousPhase(
  match: Pick<Match, 'currentHandId' | 'status'>,
): 'bidding' | 'playing' | null {
  if (!match.currentHandId) {
    return null;
  }

  switch (match.status) {
    case MatchStatus.PLAYING:
      return MatchStatus.BIDDING;
    case MatchStatus.SCORING:
      return MatchStatus.PLAYING;
    default:
      return null;
  }
}
