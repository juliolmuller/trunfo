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

  // The public profile replaces the account's name and photo once it loads.
  // Until then, or if it can't be read, the account's own are shown.
  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    return subscribeProfile(
      userId,
      (profile) => setProfileState({ userId, profile }),
      (error) => console.error('[auth] profile subscription failed', error),
    );
  }, [userId]);

  const user = useMemo(() => {
    if (!firebaseUser) {
      return firebaseUser;
    }

    const profile = profileState?.userId === firebaseUser.uid ? profileState.profile : null;

    return toUser(firebaseUser, profile);
  }, [firebaseUser, profileState]);

  const value = useMemo(() => ({ user }), [user]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
