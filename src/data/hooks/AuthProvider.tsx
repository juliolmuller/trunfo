import { onAuthStateChanged } from 'firebase/auth';
import { createContext, type ReactNode, useEffect, useMemo, useState } from 'react';

import { type User } from '~/domain/types';

import { toUser } from '../auth';
import { auth } from '../firebase';

export interface AuthState {
  /**
   * `undefined` while Firebase restores the session, `null` when signed out.
   */
  user: null | undefined | User;
}

export const AuthContext = createContext<AuthState>({ user: undefined });

export function AuthProvider({ children }: { children: ReactNode }): ReactNode {
  const [user, setUser] = useState<null | undefined | User>(undefined);

  useEffect(
    () =>
      onAuthStateChanged(auth, (firebaseUser) => {
        setUser(firebaseUser ? toUser(firebaseUser) : null);
      }),
    [],
  );

  const value = useMemo(() => ({ user }), [user]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
