import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type User } from '~/models';

import { useAuth } from '../helpers/hooks/useAuth';
import { AuthProvider } from './auth.context';

const firebaseMock = vi.hoisted(() => {
  const state = {
    listeners: [] as Array<(user: unknown) => void>,
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
  };

  return {
    state,
    auth: {
      signInWithPopup: state.signInWithPopup,
      signOut: state.signOut,
      onAuthStateChanged: (listener: (user: unknown) => void) => {
        state.listeners.push(listener);

        return vi.fn();
      },
    },
  };
});

vi.mock('~/services/firebase', () => ({
  auth: firebaseMock.auth,
  database: { ref: vi.fn() },
  firebase: {},
}));

const rawUser = {
  displayName: 'Ana',
  photoURL: 'https://avatar.test/ana.svg',
  uid: 'user-1',
};

function renderAuth() {
  return renderHook(() => useAuth(), {
    wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
  });
}

function emitAuthState(user: unknown): void {
  act(() => {
    firebaseMock.state.listeners.forEach((listener) => listener(user));
  });
}

describe('AuthProvider', () => {
  beforeEach(() => {
    firebaseMock.state.listeners.length = 0;
  });

  describe('when the auth state is still being resolved', () => {
    it('starts loading and unauthenticated', () => {
      const { result } = renderAuth();

      expect(result.current.isLoading).toBe(true);
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeUndefined();
    });
  });

  describe('when the auth state resolves without a user', () => {
    it('stops loading and keeps the user undefined', () => {
      const { result } = renderAuth();

      emitAuthState(null);

      expect(result.current.isLoading).toBe(false);
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeUndefined();
    });
  });

  describe('when the auth state resolves with a user', () => {
    it('exposes the user mapped from the provider account', () => {
      const { result } = renderAuth();

      emitAuthState(rawUser);

      expect(result.current.isLoading).toBe(false);
      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toEqual<User>({
        id: 'user-1',
        name: 'Ana',
        avatar: 'https://avatar.test/ana.svg',
      });
    });
  });

  describe('when signing in with Google', () => {
    it('returns true and exposes the authenticated user', async () => {
      firebaseMock.state.signInWithPopup.mockResolvedValue({ user: rawUser });

      const { result } = renderAuth();

      let signedIn: boolean | undefined;

      await act(async () => {
        signedIn = await result.current.signInWithGoogle();
      });

      expect(signedIn).toBe(true);
      expect(result.current.user).toMatchObject({ id: 'user-1', name: 'Ana' });
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('when signing in with Facebook', () => {
    it('uses the Facebook provider', async () => {
      firebaseMock.state.signInWithPopup.mockResolvedValue({ user: rawUser });

      const { result } = renderAuth();

      await act(async () => {
        await result.current.signInWithFacebook();
      });

      expect(firebaseMock.state.signInWithPopup).toHaveBeenCalledWith(
        expect.objectContaining({ providerId: 'facebook.com' }),
      );
    });
  });

  describe('when the sign-in popup is closed by the user', () => {
    it('returns false without authenticating', async () => {
      firebaseMock.state.signInWithPopup.mockRejectedValue({
        code: 'auth/popup-closed-by-user',
      });

      const { result } = renderAuth();

      let signedIn: boolean | undefined;

      await act(async () => {
        signedIn = await result.current.signInWithGoogle();
      });

      expect(signedIn).toBe(false);
      expect(result.current.user).toBeUndefined();
    });
  });

  describe('when the popup fails for another reason', () => {
    it('rethrows the failure', async () => {
      const error = new Error('network down');

      firebaseMock.state.signInWithPopup.mockRejectedValue(error);

      const { result } = renderAuth();

      await act(async () => {
        await expect(result.current.signInWithGoogle()).rejects.toThrow(error);
      });

      expect(result.current.user).toBeUndefined();
    });
  });

  describe('when the provider returns a user without name or avatar', () => {
    it('rejects because the account is incomplete', async () => {
      firebaseMock.state.signInWithPopup.mockResolvedValue({
        user: { ...rawUser, displayName: null },
      });

      const { result } = renderAuth();

      await act(async () => {
        await expect(result.current.signInWithGoogle()).rejects.toThrow(
          'Missing information from Google account.',
        );
      });
    });
  });

  describe('when a user is already authenticated', () => {
    it('does not open the popup again', async () => {
      const { result } = renderAuth();

      emitAuthState(rawUser);

      let signedIn: boolean | undefined;

      await act(async () => {
        signedIn = await result.current.signInWithGoogle();
      });

      expect(signedIn).toBe(true);
      expect(firebaseMock.state.signInWithPopup).not.toHaveBeenCalled();
    });
  });

  describe('when signing out', () => {
    it('clears the authenticated user', async () => {
      const { result } = renderAuth();

      emitAuthState(rawUser);

      await act(async () => {
        await result.current.signOut();
      });

      expect(firebaseMock.state.signOut).toHaveBeenCalledOnce();
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeUndefined();
      expect(result.current.isLoading).toBe(false);
    });
  });
});
