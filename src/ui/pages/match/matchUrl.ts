/**
 * The public link of a match, which anyone can open.
 */
export function matchUrl(matchId: string): string {
  return `${window.location.origin}/matches/${matchId}`;
}
