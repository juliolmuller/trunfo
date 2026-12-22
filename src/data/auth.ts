import {
  signOut as firebaseSignOut,
  type User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';

import { type Profile, type User } from '~/domain/types';

import { storedPhotoURL } from './converters';
import { auth } from './firebase';

/**
 * The user as the app shows them: their public profile when they set one,
 * otherwise their sign-in account's name and photo.
 */
export function toUser(firebaseUser: FirebaseUser, profile: null | Profile = null): User {
  const accountPhotoURL = storedPhotoURL(firebaseUser.photoURL);

  return {
    id: firebaseUser.uid,
    name:
      profile?.name
      || firebaseUser.displayName?.trim()
      || firebaseUser.email?.split('@')[0]
      || 'Jogador',
    photoURL: profile ? profile.photoURL : accountPhotoURL,
    accountPhotoURL,
  };
}

export async function signInWithGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider();

  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider);
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}

/**
 * Emulator builds only: signs in a fake Google account without the Google
 * popup, which needs Google's servers. End-to-end tests call it through
 * `window.trunfoTest.signIn`. The Auth emulator accepts any unsigned token.
 */
export async function signInAsTestUser(name: string, email: string): Promise<void> {
  const { signInWithCredential, updateProfile } = await import('firebase/auth');
  const token = JSON.stringify({ sub: email, email, name, email_verified: true });
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(token));

  if (user.displayName !== name) {
    await updateProfile(user, { displayName: name });
    await user.reload();
  }
}
