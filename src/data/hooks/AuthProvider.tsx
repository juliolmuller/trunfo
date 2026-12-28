import { type User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { createContext, type ReactNode, useEffect, useMemo, useState } from 'react';

import { type User } from '~/domain/types';

import { toUser } from '../auth';
import { auth } from '../firebase';
import { forgetUserMatches } from '../matchSources';
import { profileSource } from '../profileSource';
import { useLive } from './useLive';

export interface AuthState {
  /**
   * `undefined` while Firebase restores the session, `null` when signed out.
   * Someone signing in stays signed out until their profile is read.
   */
  user: null | undefined | User;
}

export const AuthContext = createContext<AuthState>({ user: undefined });

interface Session {
  firebaseUser: FirebaseUser | null | undefined;
  /**
   * Whether the user came in from the signed-out app, which stays as it is
   * until they are known, instead of going blank.
   */
  signingIn: boolean;
}

export function AuthProvider({ children }: { children: ReactNode }): ReactNode {
  const [{ firebaseUser, signingIn }, setSession] = useState<Session>({
    firebaseUser: undefined,
    signingIn: false,
  });
  const userId = firebaseUser?.uid;

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) =>
        setSession((current) => ({
          firebaseUser: next,
          // Another account may be chosen before the first one is known.
          signingIn: current.signingIn || current.firebaseUser === null,
        })),
      ),
    [],
  );

  // The public profile replaces the account's name and photo. There is no user
  // until it is read, so nothing written in the meantime (joining or creating a
  // match) publishes the account's name and photo over a profile the user
  // chose. If it can't be read, the account's own are used, as before profiles
  // existed.
  const { data: profile, error: profileError } = useLive(profileSource, userId);

  useEffect(() => {
    if (profileError) {
      console.error('[auth] profile subscription failed', profileError);
    }
  }, [profileError]);

  // Signing out drops what was read for the user, so signing back in, even as
  // the same user, waits for a fresh read instead of showing the old.
  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    return () => {
      profileSource.forget(userId);
      forgetUserMatches(userId);
    };
  }, [userId]);

  const profileRead = profile !== undefined || profileError !== null;

  const user = useMemo(() => {
    if (!firebaseUser) {
      return firebaseUser;
    }

    if (!profileRead) {
      return signingIn ? null : undefined;
    }

    return toUser(firebaseUser, profile ?? null);
  }, [firebaseUser, profile, profileRead, signingIn]);

  const value = useMemo(() => ({ user }), [user]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
