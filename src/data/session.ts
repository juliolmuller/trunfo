import { onAuthStateChanged } from 'firebase/auth';

import { auth } from './firebase';
import { forgetUserMatches } from './matchSources';
import { profileSource } from './profileSource';

let userId: null | string | undefined;
let session = 0;

/**
 * Drops what was read for a user as soon as their session ends, no matter who
 * asked for it: a page may load its data before any component knows the user.
 */
onAuthStateChanged(auth, (user) => {
  if (userId || !user) {
    session += 1;
    profileSource.forget();
    forgetUserMatches();
  }

  userId = user?.uid ?? null;
});

/**
 * A number that changes every time someone signs out, so work that started
 * before can tell it is out of date, even if the same user is back.
 */
export function currentSession(): number {
  return session;
}
