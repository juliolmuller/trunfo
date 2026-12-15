import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './App';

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
    database: { ref: vi.fn() },
    firebase: {},
  };
});

vi.mock('~/services/firebase', () => ({
  auth: firebaseMock.auth,
  database: firebaseMock.database,
  firebase: firebaseMock.firebase,
}));

const rawUser = {
  displayName: 'Ana',
  photoURL: 'https://avatar.test/ana.svg',
  uid: 'user-1',
};

function emitAuthState(user: unknown): void {
  act(() => {
    firebaseMock.state.listeners.forEach((listener) => listener(user));
  });
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    firebaseMock.state.listeners.length = 0;
    window.history.pushState({}, '', '/');
  });

  describe('when nobody is signed in', () => {
    it('shows the sign-in page', () => {
      render(<App />);

      emitAuthState(null);

      expect(screen.getByRole('button', { name: /Entrar com Google/ })).toBeInTheDocument();
    });
  });

  describe('when the auth state already carries a user', () => {
    it('shows the home page inside the app layout', () => {
      render(<App />);

      emitAuthState(rawUser);

      expect(screen.getByRole('button', { name: 'Acessar um jogo' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Criar um novo jogo' })).toBeInTheDocument();
    });
  });

  describe('when the user signs in with Google', () => {
    it('replaces the sign-in page with the home page', async () => {
      const user = userEvent.setup();

      firebaseMock.state.signInWithPopup.mockResolvedValue({ user: rawUser });

      render(<App />);

      emitAuthState(null);
      await user.click(screen.getByRole('button', { name: /Entrar com Google/ }));

      expect(firebaseMock.state.signInWithPopup).toHaveBeenCalledOnce();
      expect(await screen.findByRole('button', { name: 'Acessar um jogo' })).toBeInTheDocument();
    });
  });
});
