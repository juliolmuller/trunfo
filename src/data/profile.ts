import {
  collection,
  doc,
  type DocumentData,
  type FirestoreError,
  getDocsFromServer,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';

import { profileName } from '~/domain/profile';
import { MatchStatus, type Profile } from '~/domain/types';

import { profileFromDoc, storedPhotoURL } from './converters';
import { db } from './firebase';

type Unsubscribe = () => void;

const profileRef = (userId: string) => doc(db, 'users', userId);

/**
 * How long a profile from the device's cache waits for the server's answer
 * before it is used anyway, as on a connection that is up but not answering.
 */
const CACHE_GRACE_MS = 5000;

/**
 * The user's public profile, `null` while they have not set one. Online, a copy
 * from the device's cache is held back until the server answers, or for
 * `CACHE_GRACE_MS`, since a profile saved on another device may have replaced
 * it. Offline, the cache is all there is.
 */
export function subscribeProfile(
  userId: string,
  onNext: (profile: null | Profile) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  let fromServer = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const unsubscribe = onSnapshot(
    profileRef(userId),
    { includeMetadataChanges: true },
    (snapshot) => {
      const profile = profileFromDoc(snapshot.data());

      // Any profile delivered or held back replaces one still waiting, so an
      // older copy is never shown after a newer one.
      clearTimeout(timer);

      if (!snapshot.metadata.fromCache) {
        fromServer = true;
        onNext(profile);
      } else if (fromServer || !navigator.onLine) {
        onNext(profile);
      } else {
        timer = setTimeout(() => onNext(profile), CACHE_GRACE_MS);
      }
    },
    (error) => {
      // A cached profile still waiting must not replace the fallback the
      // error leads to.
      clearTimeout(timer);
      onError(error);
    },
  );

  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}

/**
 * Thrown when the profile was saved but some open matches still show the
 * previous name or photo. Saving again retries them.
 */
export class ProfileNotInMatchesError extends Error {
  /**
   * `null` when the user's matches couldn't even be listed.
   */
  public constructor(public readonly failedMatches: null | number) {
    super(`The profile could not be shown in ${failedMatches ?? 'some'} open match(es).`);
    this.name = 'ProfileNotInMatchesError';
  }
}

/**
 * Saves the user's public profile, then shows it in the matches they play in
 * that are not closed, so the table sees the change right away. Closed matches
 * keep the name and photo they were played with
 * (docs/decisions.md#d18-users-edit-their-public-profile). Throws
 * `ProfileNotInMatchesError` if any open match could not be updated.
 *
 * Only the fields in `changes` are the user's choice. The others keep the
 * profile the server holds at the time of the write, or `fallback` when none is
 * stored yet, so a field shown from an older copy is never written back over a
 * newer one.
 */
export async function saveProfile(
  userId: string,
  changes: Partial<Profile>,
  fallback: Profile,
): Promise<void> {
  const stored = await runTransaction(db, async (transaction) => {
    const current = profileFromDoc((await transaction.get(profileRef(userId))).data()) ?? fallback;
    const next = {
      name: profileName(changes.name ?? current.name),
      photoURL: storedPhotoURL(
        changes.photoURL === undefined ? current.photoURL : changes.photoURL,
      ),
    };

    transaction.set(profileRef(userId), { ...next, updatedAt: serverTimestamp() });

    return next;
  });

  let failed: null | number;

  try {
    failed = await updateOpenMatches(userId, stored);
  } catch (error) {
    console.error('[profile] could not list the matches to update', error);
    failed = null;
  }

  if (failed !== 0) {
    throw new ProfileNotInMatchesError(failed);
  }
}

function showsProfile(player: DocumentData | undefined, profile: Profile): boolean {
  return player?.name === profile.name && (player?.photoURL ?? null) === profile.photoURL;
}

function sameProfile(stored: null | Profile, profile: Profile): boolean {
  return stored?.name === profile.name && stored.photoURL === profile.photoURL;
}

/**
 * Writes the profile to the user's own player record in each open match they
 * are a member of, and returns how many writes failed. Each write is a
 * transaction that reads the stored profile again, so a save that another one
 * overtook never replaces the newer name and photo. One match failing, for
 * example because it was closed meanwhile, doesn't stop the others.
 */
async function updateOpenMatches(userId: string, profile: Profile): Promise<number> {
  // From the server only: a list from the device's cache may lack some open
  // matches, which would then be skipped without a failure.
  const snapshot = await getDocsFromServer(
    query(collection(db, 'matches'), where('memberIds', 'array-contains', userId)),
  );

  const writes = snapshot.docs
    .filter((matchDoc) => {
      const data = matchDoc.data();

      return (
        data.status !== MatchStatus.CLOSED
        && data.players?.[userId]?.kind === 'user'
        && !showsProfile(data.players[userId], profile)
      );
    })
    .map((matchDoc) =>
      runTransaction(db, async (transaction) => {
        const current = profileFromDoc((await transaction.get(profileRef(userId))).data());
        const match = (await transaction.get(matchDoc.ref)).data();
        const player = match?.players?.[userId];

        if (
          !sameProfile(current, profile)
          || match?.status === MatchStatus.CLOSED
          || player?.kind !== 'user'
          || showsProfile(player, profile)
        ) {
          return;
        }

        transaction.update(matchDoc.ref, {
          [`players.${userId}.name`]: profile.name,
          [`players.${userId}.photoURL`]: profile.photoURL,
        });
      }),
    );

  const failures = (await Promise.allSettled(writes)).filter(
    (result) => result.status === 'rejected',
  );

  if (failures.length > 0) {
    console.error('[profile] could not update some matches', failures);
  }

  return failures.length;
}
