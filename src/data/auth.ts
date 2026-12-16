import {
  signOut as firebaseSignOut,
  type User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';

import { type User } from '~/domain/types';

import { auth } from './firebase';

export function toUser(firebaseUser: FirebaseUser): User {
  return {
    id: firebaseUser.uid,
    name: firebaseUser.displayName?.trim() || firebaseUser.email?.split('@')[0] || 'Jogador',
    photoURL: firebaseUser.photoURL,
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
