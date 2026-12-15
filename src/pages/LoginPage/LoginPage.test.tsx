import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthContext, type AuthContextProps } from '~/contexts';

import { LoginPage } from './LoginPage';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

function renderLoginPage() {
  const signInWithGoogle = vi.fn();
  const signInWithFacebook = vi.fn();
  const context = { signInWithGoogle, signInWithFacebook } as unknown as AuthContextProps;

  render(
    <AuthContext value={context}>
      <LoginPage />
    </AuthContext>,
  );

  return { signInWithGoogle, signInWithFacebook };
}

describe('LoginPage', () => {
  describe('when the user signs in with Google', () => {
    it('starts the Google sign-in flow', async () => {
      const user = userEvent.setup();
      const { signInWithGoogle, signInWithFacebook } = renderLoginPage();

      await user.click(screen.getByRole('button', { name: /Entrar com Google/ }));

      expect(signInWithGoogle).toHaveBeenCalledOnce();
      expect(signInWithFacebook).not.toHaveBeenCalled();
    });
  });

  describe('when the user signs in with Facebook', () => {
    it('starts the Facebook sign-in flow', async () => {
      const user = userEvent.setup();
      const { signInWithGoogle, signInWithFacebook } = renderLoginPage();

      await user.click(screen.getByRole('button', { name: /Entrar com Facebook/ }));

      expect(signInWithFacebook).toHaveBeenCalledOnce();
      expect(signInWithGoogle).not.toHaveBeenCalled();
    });
  });
});
