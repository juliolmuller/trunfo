import { PASS_PARAM } from './matchPass';

/**
 * The public link of a match, which anyone can open to follow it.
 */
export function matchUrl(matchId: string): string {
  return `${window.location.origin}/matches/${matchId}`;
}

/**
 * The link of a match with its code, which also lets people join it.
 */
export function matchJoinUrl(matchId: string, code: string): string {
  return `${matchUrl(matchId)}?${PASS_PARAM}=${code}`;
}
