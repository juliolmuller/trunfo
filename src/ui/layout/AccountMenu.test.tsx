import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signInWithGoogle } from '~/data/auth';
import { theme } from '~/ui/theme/theme';

import { FeedbackProvider } from '../components/Feedback';
import { AccountMenu } from './AccountMenu';

vi.mock('~/data/auth', () => ({ signInWithGoogle: vi.fn(), signOut: vi.fn() }));
vi.mock('~/data/hooks', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('./ProfileDialog', () => ({ ProfileDialog: () => null }));

const realMatchMedia = window.matchMedia;

/**
 * Answers the "below `sm`" query the way a phone or a wide screen would.
 */
function setScreen(size: 'phone' | 'wide'): void {
  window.matchMedia = (query: string) =>
    Object.defineProperty(realMatchMedia(query), 'matches', {
      value: size === 'phone' && query.includes('max-width'),
    });
}

function renderMenu(): void {
  render(
    <ThemeProvider theme={theme}>
      <FeedbackProvider>
        <AccountMenu />
      </FeedbackProvider>
    </ThemeProvider>,
  );
}

describe('AccountMenu', () => {
  beforeEach(() => {
    vi.mocked(signInWithGoogle).mockReset().mockResolvedValue();
  });

  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });

  describe('when signed out on a phone', () => {
    beforeEach(() => setScreen('phone'));

    it('shows the sign-in button as an icon, without its text', () => {
      renderMenu();

      expect(screen.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
      expect(screen.queryByText('Entrar com Google')).not.toBeInTheDocument();
    });

    it('signs in from the icon', async () => {
      renderMenu();

      await userEvent.click(screen.getByRole('button', { name: 'Entrar com Google' }));

      expect(signInWithGoogle).toHaveBeenCalledOnce();
    });
  });

  describe('when signed out on a wide screen', () => {
    it('shows the sign-in button with its text', () => {
      setScreen('wide');
      renderMenu();

      expect(screen.getByText('Entrar com Google')).toBeVisible();
    });
  });
});
