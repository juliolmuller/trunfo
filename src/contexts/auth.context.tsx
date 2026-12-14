import {
  type AuthProvider,
  FacebookAuthProvider,
  type User as FirebaseUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as signOutFromFirebase,
} from 'firebase/auth';
import { createContext, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';

import { type User } from '~/models';
import { auth } from '~/services/firebase';

export interface AuthContextProps {
  isAuthenticated: boolean;
  isLoading: boolean;
  signInWithFacebook: () => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  user: undefined | User;
}

export interface AuthProviderProps {
  children: ReactNode;
}

export const AuthContext = createContext({} as AuthContextProps);

export function AuthProvider({ children }: AuthProviderProps): ReactNode {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User>();
  const isAuthenticated = Boolean(user);

  const setUserFromRaw = useCallback((rawUser: FirebaseUser): void => {
    const { displayName: name, photoURL: avatar, uid: id } = rawUser;

    if (!name || !avatar) {
      throw new Error('Missing information from Google account.');
    }

    setUser({ id, name, avatar });
  }, []);

  const handleSignIn = useCallback(
    async (provider: AuthProvider): Promise<boolean> => {
      if (user) {
        return true;
      }

      try {
        setIsLoading(true);

        const response = await signInWithPopup(auth, provider);

        if (!response.user) {
          throw new Error('Failed to get data from Google Account.');
        }

        setUserFromRaw(response.user);

        return true;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        if (error.code === 'auth/popup-closed-by-user') {
          return false;
        }

        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [setUserFromRaw, user],
  );

  const signInWithFacebook = useCallback((): Promise<boolean> => {
    const facebookAuthProvider = new FacebookAuthProvider();

    return handleSignIn(facebookAuthProvider);
  }, [handleSignIn]);

  const signInWithGoogle = useCallback((): Promise<boolean> => {
    const googleAuthProvider = new GoogleAuthProvider();

    return handleSignIn(googleAuthProvider);
  }, [handleSignIn]);

  const signOut = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    await signOutFromFirebase(auth);
    setUser(undefined);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    // Return of function ("unregister") will be called when component unmounts
    return onAuthStateChanged(auth, (rawUser) => {
      if (rawUser) {
        setUserFromRaw(rawUser);
      }

      setIsLoading(false);
    });
  }, [setUserFromRaw]);

  const value = useMemo<AuthContextProps>(() => {
    return {
      isAuthenticated,
      isLoading,
      user,
      signInWithGoogle,
      signInWithFacebook,
      signOut,
    };
  }, [isAuthenticated, isLoading, user, signInWithGoogle, signInWithFacebook, signOut]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
