import { ThemeProvider } from '@mui/material/styles';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type MatchState } from '~/data/hooks';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

import { MatchPage } from './MatchPage';

const state = vi.hoisted(() => ({
  match: { match: undefined, hands: undefined, stale: false, error: null } as MatchState,
}));

vi.mock('~/data/hooks', () => ({
  useAuth: () => ({ user: { id: 'u2', name: 'Bruno Lima' } }),
  useMatch: () => state.match,
}));

vi.mock('~/data/matches', () => ({
  acceptOwnershipOffer: vi.fn(() => new Promise(() => undefined)),
  declineOwnershipOffer: vi.fn(),
  OfferGoneError: class extends Error {},
}));

vi.mock('~/data/auth', () => ({ signInWithGoogle: vi.fn(), signOut: vi.fn() }));
vi.mock('~/data/profile', () => ({ saveProfile: vi.fn() }));

const OFFERED = buildMatch({
  offer: { id: 'o1', madeAt: new Date(0), name: 'Bruno Lima', userId: 'u2' },
});

function renderMatch(): ReturnType<typeof renderWithTheme> {
  return renderWithTheme(
    <MemoryRouter initialEntries={['/matches/match-1']}>
      <Routes>
        <Route path="/matches/:matchId" element={<MatchPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('MatchPage', () => {
  describe('when the match is offered to the user', () => {
    beforeEach(() => {
      state.match = { match: OFFERED, hands: undefined, stale: false, error: null };
    });

    it('lets them answer while the history is still loading', () => {
      renderMatch();

      expect(screen.getByRole('button', { name: 'Aceitar' })).toBeInTheDocument();
    });

    it('keeps an answer pending when the history arrives', async () => {
      const page = renderMatch();

      await userEvent.click(screen.getByRole('button', { name: 'Aceitar' }));

      state.match = { ...state.match, hands: [] };
      page.rerender(
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={['/matches/match-1']}>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>,
      );

      expect(screen.getByRole('button', { name: 'Aceitar' })).toBeDisabled();
    });

    it('starts a replacement offer with fresh buttons', async () => {
      state.match = { ...state.match, hands: [] };
      const page = renderMatch();

      await userEvent.click(screen.getByRole('button', { name: 'Aceitar' }));

      state.match = {
        ...state.match,
        match: { ...OFFERED, offer: { ...OFFERED.offer!, id: 'o2', madeAt: new Date(1) } },
      };
      page.rerender(
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={['/matches/match-1']}>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>,
      );

      expect(screen.getByRole('button', { name: 'Aceitar' })).toBeEnabled();
    });

    it('lets them answer when the history fails to load', () => {
      state.match = { ...state.match, error: new Error('denied') };

      renderMatch();

      expect(screen.getByRole('button', { name: 'Aceitar' })).toBeInTheDocument();
    });
  });
});
