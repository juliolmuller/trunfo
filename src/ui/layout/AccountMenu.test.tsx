import { ThemeProvider } from '@mui/material/styles';
import { act, render, screen } from '@testing-library/react';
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

let size: 'phone' | 'wide';
let listeners: Set<() => void>;

/**
 * Answers the "below `sm`" query the way a phone or a wide screen would, and
 * tells the listeners when the size changes.
 */
function setScreen(next: 'phone' | 'wide'): void {
  size = next;
  act(() => listeners.forEach((listener) => listener()));
}

function matchScreen(query: string): MediaQueryList {
  return Object.defineProperties(realMatchMedia(query), {
    matches: { get: () => size === 'phone' && query.includes('max-width') },
    addEventListener: {
      value: (_type: string, listener: () => void) => listeners.add(listener),
    },
    removeEventListener: {
      value: (_type: string, listener: () => void) => listeners.delete(listener),
    },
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
    listeners = new Set();
    window.matchMedia = matchScreen;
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

  it('keeps the focus on the sign-in button when the screen changes size', () => {
    setScreen('wide');
    renderMenu();

    const button = screen.getByRole('button', { name: 'Entrar com Google' });

    button.focus();

    setScreen('phone');

    expect(screen.queryByText('Entrar com Google')).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    setScreen('wide');

    expect(screen.getByText('Entrar com Google')).toBeVisible();
    expect(button).toHaveFocus();
  });

  it('gives the icon a touch target of at least 48 px', () => {
    setScreen('phone');
    renderMenu();

    expect(screen.getByRole('button', { name: 'Entrar com Google' })).toHaveStyle({
      minWidth: '48px',
      minHeight: '48px',
    });
  });
});
