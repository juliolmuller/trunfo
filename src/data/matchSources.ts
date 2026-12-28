import { type Hand, type Match } from '~/domain/types';

import { LiveSource } from './live';
import {
  type Snapshot,
  subscribeHands,
  subscribeMatch,
  subscribeMatchCode,
  subscribeMatchesToFollow,
  subscribeMyMatches,
  subscribeOfferedMatches,
} from './matches';

/**
 * The matches as every page shares them, live.
 */

/**
 * By match.
 */
export const matchSource = new LiveSource<Snapshot<Match | null>>((...args) =>
  subscribeMatch(...args),
);
export const handsSource = new LiveSource<Hand[]>((...args) => subscribeHands(...args));
export const matchCodeSource = new LiveSource<null | string>((...args) =>
  subscribeMatchCode(...args),
);

/**
 * By user.
 */
export const myMatchesSource = new LiveSource<Match[]>((...args) => subscribeMyMatches(...args));
export const offeredMatchesSource = new LiveSource<Match[]>((...args) =>
  subscribeOfferedMatches(...args),
);
export const matchesToFollowSource = new LiveSource<Match[]>((...args) =>
  subscribeMatchesToFollow(...args),
);

/**
 * Drops what only this user may see, once they sign out. The matches and their
 * hands are public to whoever has the link.
 */
export function forgetUserMatches(userId: string): void {
  matchCodeSource.forget();
  myMatchesSource.forget(userId);
  offeredMatchesSource.forget(userId);
  matchesToFollowSource.forget(userId);
}
