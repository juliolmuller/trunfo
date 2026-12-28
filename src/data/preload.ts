import { canSeeMatchCode } from '~/domain/permissions';
import { MatchStatus } from '~/domain/types';

import { auth, hasRealtimeDatabase } from './firebase';
import {
  handsSource,
  matchCodeSource,
  matchesToFollowSource,
  matchSource,
  myMatchesSource,
  offeredMatchesSource,
} from './matchSources';
import { profileSource } from './profileSource';

/**
 * Loads what a page shows before the page opens. Each resolves once everything
 * the page starts with is there, failures included, which the page shows.
 */

/**
 * The signed-in user, with their profile. Resolves to their id.
 */
export async function loadSession(): Promise<null | string> {
  await auth.authStateReady();

  const userId = auth.currentUser?.uid ?? null;

  if (userId) {
    await profileSource.load(userId);
  }

  return userId;
}

/**
 * How many matches the home page loads in the background.
 */
const MATCHES_AHEAD = 3;

/**
 * The lists of the home page. The user's latest open matches follow in the
 * background, being what they most likely open next.
 */
export async function loadHome(): Promise<void> {
  const userId = await loadSession();

  if (!userId) {
    return;
  }

  const [{ data: matches = [] }] = await Promise.all([
    myMatchesSource.load(userId),
    offeredMatchesSource.load(userId),
    matchesToFollowSource.load(userId),
  ]);

  matches
    .filter(({ status }) => status !== MatchStatus.CLOSED)
    .slice(0, MATCHES_AHEAD)
    .forEach(({ id }) => loadMatch(id));
}

/**
 * Brings the code that tells who is connected and where the match is in use, so
 * the page knows both soon after it opens. It doesn't wait for it, and a
 * failure shows up when the page needs it.
 */
function loadRealtimeCode(): void {
  if (hasRealtimeDatabase) {
    Promise.all([import('./instance'), import('./presence')]).catch(() => undefined);
  }
}

/**
 * A match and its hands, for its page and the ones of its players.
 */
export async function loadMatch(matchId: string): Promise<void> {
  loadRealtimeCode();

  const [userId, { data: snapshot }] = await Promise.all([
    loadSession(),
    matchSource.load(matchId),
    handsSource.load(matchId),
  ]);
  const match = snapshot?.data;

  // The code only shows while the match is accepting players.
  if (match?.status === MatchStatus.PLAYERS_JOINING && canSeeMatchCode(match, userId)) {
    await matchCodeSource.load(matchId);
  }
}
