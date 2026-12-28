import { act, render, screen } from '@testing-library/react';
import { type User as FirebaseUser } from 'firebase/auth';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Profile } from '~/domain/types';

import { forgetUserMatches } from '../matchSources';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './useAuth';

type AuthListener = (user: FirebaseUser | null) => void;

const authListeners = vi.hoisted(() => new Set<AuthListener>());
let profileListener: (profile: null | Profile) => void = () => undefined;

vi.mock('../firebase', () => ({ auth: {} }));

vi.mock('../matchSources', () => ({ forgetUserMatches: vi.fn() }));

vi.mock('firebase/auth', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  onAuthStateChanged: (_auth: unknown, listener: AuthListener) => {
    authListeners.add(listener);

    return () => authListeners.delete(listener);
  },
}));

vi.mock('../profile', () => ({
  subscribeProfile: (_userId: string, onNext: typeof profileListener) => {
    profileListener = onNext;

    return () => undefined;
  },
}));

function authListener(user: FirebaseUser | null): void {
  authListeners.forEach((listener) => listener(user));
}

const ana = {
  uid: 'u1',
  displayName: 'Ana',
  email: 'ana@example.com',
  photoURL: null,
} as FirebaseUser;

function Shown(): ReactNode {
  const { user } = useAuth();

  if (user === undefined) {
    return 'loading';
  }

  return user ? user.name : 'signed out';
}

describe('AuthProvider', () => {
  beforeEach(() => {
    // Whoever an earlier test signed in is gone.
    authListener(null);
    render(
      <AuthProvider>
        <Shown />
      </AuthProvider>,
    );
  });

  it('keeps the user loading until their profile is read', () => {
    act(() => authListener(ana));

    expect(screen.getByText('loading')).toBeInTheDocument();

    act(() => profileListener({ name: 'Aninha', photoURL: null }));

    expect(screen.getByText('Aninha')).toBeInTheDocument();
  });

  it('leaves the signed-out app as it is until the profile of who signs in is read', () => {
    act(() => authListener(null));
    act(() => authListener(ana));

    expect(screen.getByText('signed out')).toBeInTheDocument();

    act(() => profileListener({ name: 'Aninha', photoURL: null }));

    expect(screen.getByText('Aninha')).toBeInTheDocument();
  });

  it('stays signed out when another account is chosen before the first profile is read', () => {
    act(() => authListener(null));
    act(() => authListener(ana));
    act(() => authListener({ ...ana, uid: 'u2', displayName: 'Bia' }));

    expect(screen.getByText('signed out')).toBeInTheDocument();

    act(() => profileListener(null));

    expect(screen.getByText('Bia')).toBeInTheDocument();
  });

  it('shows the account name when there is no profile', () => {
    act(() => authListener(ana));
    act(() => profileListener(null));

    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  describe('when the same user signs out and back in', () => {
    it('waits for a fresh profile instead of showing the old one', () => {
      act(() => authListener(ana));
      act(() => profileListener({ name: 'Aninha', photoURL: null }));
      act(() => authListener(null));

      expect(screen.getByText('signed out')).toBeInTheDocument();

      act(() => authListener(ana));

      expect(screen.getByText('signed out')).toBeInTheDocument();

      act(() => profileListener({ name: 'Nina', photoURL: null }));

      expect(screen.getByText('Nina')).toBeInTheDocument();
    });

    it("drops what was read of the user's matches", () => {
      act(() => authListener(ana));
      vi.mocked(forgetUserMatches).mockClear();
      act(() => authListener(null));

      expect(forgetUserMatches).toHaveBeenCalled();
    });
  });
});
