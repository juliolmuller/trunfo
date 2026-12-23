import { ThemeProvider } from '@mui/material/styles';
import { render, type RenderResult, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { KeyboardProvider } from '~/ui/keyboard/KeyboardProvider';
import { theme } from '~/ui/theme/theme';

import { ShortcutsButton } from './ShortcutsButton';
import { type MatchView } from './types';

const view: MatchView = {
  canManage: true,
  currentHand: null,
  hands: [],
  isOwner: true,
  match: buildMatch({ status: MatchStatus.AWAITING }),
  me: null,
  playerById: () => undefined,
  rows: [],
  user: null,
};

const show = (): RenderResult =>
  render(
    <ThemeProvider theme={theme}>
      <KeyboardProvider>
        <ShortcutsButton tableShown view={view} />
      </KeyboardProvider>
    </ThemeProvider>,
  );

const realMatchMedia = window.matchMedia;

describe('ShortcutsButton on a device without a mouse', () => {
  beforeEach(() => {
    window.matchMedia = (query: string) =>
      Object.defineProperty(realMatchMedia(query), 'matches', { value: false });
  });

  afterEach(() => {
    window.matchMedia = realMatchMedia;
    localStorage.clear();
  });

  it('stays hidden until a key is used', () => {
    show();

    expect(screen.queryByRole('button', { name: /Atalhos/ })).not.toBeInTheDocument();
  });

  it('shows while the shortcuts are off, to turn them back on', async () => {
    const user = userEvent.setup();

    localStorage.setItem('trunfo.keyboard.shortcuts', 'false');
    show();
    await user.click(screen.getByRole('button', { name: /Atalhos/ }));
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(localStorage.getItem('trunfo.keyboard.shortcuts')).toBe('true');
    expect(await screen.findByRole('button', { name: /Atalhos/ })).toHaveFocus();
  });
});
