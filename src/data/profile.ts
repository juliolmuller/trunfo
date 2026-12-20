import {
  collection,
  doc,
  type DocumentData,
  type FirestoreError,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';

import { profileName } from '~/domain/profile';
import { MatchStatus, type Profile } from '~/domain/types';

import { profileFromDoc, storedPhotoURL } from './converters';
import { db } from './firebase';

type Unsubscribe = () => void;

const profileRef = (userId: string) => doc(db, 'users', userId);

/**
 * The user's public profile, `null` while they have not set one.
 */
export function subscribeProfile(
  userId: string,
  onNext: (profile: null | Profile) => void,
  onError: (error: FirestoreError) => void,
): Unsubscribe {
  return onSnapshot(
    profileRef(userId),
    (snapshot) => onNext(profileFromDoc(snapshot.data())),
    onError,
  );
}

/**
 * Thrown when the profile was saved but some open matches still show the
 * previous name or photo. Saving again retries them.
 */
export class ProfileNotInMatchesError extends Error {
  public constructor(public readonly failedMatches: number) {
    super(`The profile could not be shown in ${failedMatches} open match(es).`);
    this.name = 'ProfileNotInMatchesError';
  }
}

/**
 * Saves the user's public profile, then shows it in the matches they play in
 * that are not closed, so the table sees the change right away. Closed matches
 * keep the name and photo they were played with
 * (docs/decisions.md#d17-users-edit-their-public-profile). Throws
 * `ProfileNotInMatchesError` if any open match could not be updated.
 */
export async function saveProfile(userId: string, profile: Profile): Promise<void> {
  const stored = { name: profileName(profile.name), photoURL: storedPhotoURL(profile.photoURL) };

  await setDoc(profileRef(userId), { ...stored, updatedAt: serverTimestamp() });

  const failed = await updateOpenMatches(userId, stored);

  if (failed > 0) {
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
  const snapshot = await getDocs(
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
