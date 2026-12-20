import { ThemeProvider } from '@mui/material/styles';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type MatchState } from '~/data/hooks';
import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

import { MatchPage } from './MatchPage';

const state = vi.hoisted(() => ({
  match: {
    match: undefined,
    hands: undefined,
    stale: false,
    error: null,
  } as MatchState,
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
      state.match = {
        match: OFFERED,
        hands: undefined,
        stale: false,
        error: null,
      };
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
        match: {
          ...OFFERED,
          offer: { ...OFFERED.offer!, id: 'o2', madeAt: new Date(1) },
        },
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

  describe('before the first hand', () => {
    beforeEach(() => {
      state.match = {
        match: buildMatch({ status: MatchStatus.PLAYERS_JOINING }),
        hands: [],
        stale: false,
        error: null,
      };
    });

    it('keeps the scoreboard out of the page', () => {
      renderMatch();

      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('table', { name: 'Placar acumulado do jogo' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('once a hand has started', () => {
    beforeEach(() => {
      state.match = {
        match: buildMatch({
          status: MatchStatus.BIDDING,
          currentHandId: 'hand-0',
        }),
        hands: [buildHand()],
        stale: false,
        error: null,
      };
    });

    it('shows the scoreboard in a resizable side panel on wide screens', () => {
      renderMatch();

      expect(screen.getByRole('complementary')).toContainElement(
        screen.getByRole('table', { name: 'Placar acumulado do jogo' }),
      );
      expect(screen.getByRole('separator', { name: 'Largura do placar' })).toBeInTheDocument();
    });

    describe('on a phone', () => {
      let matchMedia: typeof window.matchMedia;

      beforeEach(() => {
        matchMedia = window.matchMedia;
        window.matchMedia = (query: string) =>
          Object.defineProperty(matchMedia(query), 'matches', { value: false });
      });

      afterEach(() => {
        window.matchMedia = matchMedia;
      });

      it('shows the scoreboard in its own tab', async () => {
        renderMatch();

        expect(screen.queryByRole('separator')).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('tab', { name: 'Placar' }));

        expect(screen.getByRole('table', { name: 'Placar acumulado do jogo' })).toBeInTheDocument();
      });
    });
  });
});
