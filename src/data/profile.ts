import {
  collection,
  doc,
  type FirestoreError,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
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
 * Saves the user's public profile, then shows it in the matches they play in
 * that are not closed, so the table sees the change right away. Closed matches
 * keep the name and photo they were played with
 * (docs/decisions.md#d17-users-edit-their-public-profile).
 */
export async function saveProfile(userId: string, profile: Profile): Promise<void> {
  const stored = { name: profileName(profile.name), photoURL: storedPhotoURL(profile.photoURL) };

  await setDoc(profileRef(userId), { ...stored, updatedAt: serverTimestamp() });
  await updateOpenMatches(userId, stored);
}

/**
 * Writes the profile to the user's own player record in each open match they
 * are a member of. One match failing, for example because it was closed
 * meanwhile, doesn't stop the others.
 */
async function updateOpenMatches(userId: string, profile: Profile): Promise<void> {
  const snapshot = await getDocs(
    query(collection(db, 'matches'), where('memberIds', 'array-contains', userId)),
  );

  const writes = snapshot.docs
    .filter((matchDoc) => {
      const data = matchDoc.data();
      const player = data.players?.[userId];

      return (
        data.status !== MatchStatus.CLOSED
        && player?.kind === 'user'
        && (player.name !== profile.name || (player.photoURL ?? null) !== profile.photoURL)
      );
    })
    .map((matchDoc) =>
      updateDoc(matchDoc.ref, {
        [`players.${userId}.name`]: profile.name,
        [`players.${userId}.photoURL`]: profile.photoURL,
      }),
    );

  const results = await Promise.allSettled(writes);
  const failures = results.filter((result) => result.status === 'rejected');

  if (failures.length > 0) {
    console.error('[profile] could not update some matches', failures);
  }
}
