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

/**
 * The widths on each side of the theme's `sm` breakpoint (600 px).
 */
const PHONE = 599;
const WIDE = 600;

let width: number;
let listeners: Set<() => void>;

/**
 * Sets the width the `max-width` queries are compared with, and tells the
 * listeners about it.
 */
function setScreenWidth(next: number): void {
  width = next;
  act(() => listeners.forEach((listener) => listener()));
}

function matchScreen(query: string): MediaQueryList {
  const maxWidth = /max-width:\s*([\d.]+)px/.exec(query)?.[1];

  return Object.defineProperties(realMatchMedia(query), {
    matches: { get: () => maxWidth !== undefined && width <= Number(maxWidth) },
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
    beforeEach(() => setScreenWidth(PHONE));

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
      setScreenWidth(WIDE);
      renderMenu();

      expect(screen.getByText('Entrar com Google')).toBeVisible();
    });
  });

  it('keeps the focus on the sign-in button when the screen changes size', () => {
    setScreenWidth(WIDE);
    renderMenu();

    const button = screen.getByRole('button', { name: 'Entrar com Google' });

    button.focus();

    setScreenWidth(PHONE);

    expect(screen.queryByText('Entrar com Google')).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    setScreenWidth(WIDE);

    expect(screen.getByText('Entrar com Google')).toBeVisible();
    expect(button).toHaveFocus();
  });
});
