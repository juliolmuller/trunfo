import { type User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { createContext, type ReactNode, useEffect, useMemo, useState } from 'react';

import { type Profile, type User } from '~/domain/types';

import { toUser } from '../auth';
import { auth } from '../firebase';
import { subscribeProfile } from '../profile';

export interface AuthState {
  /**
   * `undefined` while Firebase restores the session, `null` when signed out.
   */
  user: null | undefined | User;
}

export const AuthContext = createContext<AuthState>({ user: undefined });

interface ProfileState {
  profile: null | Profile;
  userId: string;
}

export function AuthProvider({ children }: { children: ReactNode }): ReactNode {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null | undefined>(undefined);
  const [profileState, setProfileState] = useState<null | ProfileState>(null);
  const userId = firebaseUser?.uid;

  useEffect(() => onAuthStateChanged(auth, setFirebaseUser), []);

  // The public profile replaces the account's name and photo. The user stays
  // `undefined`, still loading, until it is read, so nothing written in the
  // meantime (joining or creating a match) publishes the account's name and
  // photo over a profile the user chose. If it can't be read, the account's
  // own are used, as before profiles existed.
  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    const unsubscribe = subscribeProfile(
      userId,
      (profile) => setProfileState({ userId, profile }),
      (error) => {
        console.error('[auth] profile subscription failed', error);
        setProfileState({ userId, profile: null });
      },
    );

    // Signing out drops the profile read, so signing back in, even as the
    // same user, waits for a fresh one instead of showing the old.
    return () => {
      unsubscribe();
      setProfileState(null);
    };
  }, [userId]);

  const user = useMemo(() => {
    if (!firebaseUser) {
      return firebaseUser;
    }

    if (profileState?.userId !== firebaseUser.uid) {
      return undefined;
    }

    return toUser(firebaseUser, profileState.profile);
  }, [firebaseUser, profileState]);

  const value = useMemo(() => ({ user }), [user]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
