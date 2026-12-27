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

const USER = { id: 'u2', name: 'Bruno Lima' };

const state = vi.hoisted(() => ({
  lowBattery: undefined as boolean | undefined,
  user: undefined as { id: string; name: string } | undefined,
  match: {
    match: undefined,
    hands: undefined,
    stale: false,
    error: null,
  } as MatchState,
}));

vi.mock('~/data/hooks', () => ({
  useMatchCode: () => null,
  useAuth: () => ({ user: state.user }),
  useConnected: () => null,
  useLowBattery: () => state.lowBattery,
  useMatch: () => state.match,
  useMyMatches: () => ({ matches: [], error: null }),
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

const realMatchMedia = window.matchMedia;

/**
 * Makes every media query match on a wide screen, and none on a phone.
 */
function setScreen(size: 'phone' | 'wide'): void {
  window.matchMedia = (query: string) =>
    Object.defineProperty(realMatchMedia(query), 'matches', { value: size === 'wide' });
}

beforeEach(() => {
  state.user = USER;
  // jsdom has no layout, so it can't scroll.
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

// A key of its own, as each visit has, so no test comes back to another's tab.
function renderMatch(key: string = crypto.randomUUID()): ReturnType<typeof renderWithTheme> {
  return renderWithTheme(
    <MemoryRouter initialEntries={[{ key, pathname: '/matches/match-1' }]}>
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

    it('keeps the scoreboard panel out of wide screens', () => {
      setScreen('wide');
      renderMatch();

      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      expect(screen.queryByRole('separator')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('table', { name: 'Placar acumulado do jogo' }),
      ).not.toBeInTheDocument();
    });

    it('keeps the history out of wide screens', () => {
      setScreen('wide');
      renderMatch();

      expect(
        screen.queryByRole('heading', { name: 'Histórico de partidas' }),
      ).not.toBeInTheDocument();
    });

    it('shows the table on phones without any tabs', () => {
      setScreen('phone');
      renderMatch();

      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
      expect(screen.queryByRole('tab')).not.toBeInTheDocument();
      expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Histórico de partidas' }),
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
      setScreen('wide');
      renderMatch();

      expect(screen.getByRole('complementary')).toContainElement(
        screen.getByRole('table', { name: 'Placar acumulado do jogo' }),
      );
      expect(screen.getByRole('separator', { name: 'Largura do placar' })).toBeInTheDocument();
    });

    it('shows the scoreboard in its own tab on phones', async () => {
      setScreen('phone');
      renderMatch();

      expect(screen.queryByRole('separator')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('tab', { name: 'Placar' }));

      expect(screen.getByRole('table', { name: 'Placar acumulado do jogo' })).toBeInTheDocument();
    });

    it('starts a section at its top when its tab is opened', async () => {
      setScreen('phone');
      renderMatch();

      await userEvent.click(screen.getByRole('tab', { name: 'Placar' }));

      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('keeps the history out of wide screens until a hand is closed', () => {
      setScreen('wide');
      renderMatch();

      expect(
        screen.queryByRole('heading', { name: 'Histórico de partidas' }),
      ).not.toBeInTheDocument();
    });

    it('keeps the history tab out of phones until a hand is closed', () => {
      setScreen('phone');
      renderMatch();

      expect(screen.getByRole('tab', { name: 'Mesa' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tab', { name: 'Placar' })).toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'Histórico' })).not.toBeInTheDocument();
    });

    it('keeps a pending answer to an offer when the side panel appears', async () => {
      setScreen('wide');
      state.match = { ...state.match, match: OFFERED, hands: undefined };
      const page = renderMatch();

      await userEvent.click(screen.getByRole('button', { name: 'Aceitar' }));

      state.match = { ...state.match, hands: [buildHand()] };
      page.rerender(
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={['/matches/match-1']}>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>,
      );

      expect(screen.getByRole('complementary')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Aceitar' })).toBeDisabled();
    });
  });

  describe('when the user owns the match', () => {
    const showAs = (status: MatchStatus): void => {
      const currentHandId = status === MatchStatus.AWAITING ? null : 'hand-0';

      state.match = {
        match: buildMatch({ owner: 'u2', status, currentHandId }),
        hands: currentHandId ? [buildHand()] : [],
        stale: false,
        error: null,
      };
      renderMatch();
    };

    it('keeps the players out of the page between hands', () => {
      showAs(MatchStatus.AWAITING);

      expect(screen.getByRole('button', { name: 'Dar as cartas' })).toBeInTheDocument();
      expect(screen.queryByText('Gerenciar jogadores')).not.toBeInTheDocument();
    });

    it.each([MatchStatus.BIDDING, MatchStatus.PLAYING, MatchStatus.SCORING])(
      'keeps the players out of the page while the match is %s',
      (status) => {
        showAs(status);

        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
        expect(screen.queryByText(/Gerenciar jogadores/)).not.toBeInTheDocument();
        expect(screen.queryByRole('textbox', { name: 'Nome do jogador' })).not.toBeInTheDocument();
      },
    );
  });

  describe('once a hand has been closed', () => {
    beforeEach(() => {
      state.match = {
        match: buildMatch({ status: MatchStatus.BIDDING, currentHandId: 'hand-1' }),
        hands: [
          buildHand({ bids: [1, 0, 1], tricksWon: [1, 1, 1], closedAt: new Date(0) }),
          buildHand({ index: 1 }),
        ],
        stale: false,
        error: null,
      };
    });

    it('comes back to the same place, once the sign-in is known', () => {
      setScreen('phone');
      vi.spyOn(window, 'scrollY', 'get').mockReturnValue(300);

      const visit = renderMatch('visit');

      window.dispatchEvent(new Event('scroll'));
      visit.unmount();
      state.user = undefined;

      const page = renderMatch('visit');

      expect(window.scrollTo).not.toHaveBeenCalled();

      state.user = USER;
      page.rerender(
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>,
      );

      expect(window.scrollTo).toHaveBeenCalledWith(0, 300);
    });

    it('comes back to the same place of the side panel on wide screens', () => {
      setScreen('wide');

      const visit = renderMatch('panel-visit');
      const panel = screen.getByRole('complementary');

      panel.scrollTop = 120;
      panel.dispatchEvent(new Event('scroll'));
      visit.unmount();
      renderMatch('panel-visit');

      expect(screen.getByRole('complementary').scrollTop).toBe(120);
    });

    it('shows the history below the table on wide screens', () => {
      setScreen('wide');
      renderMatch();

      expect(screen.getByRole('heading', { name: 'Histórico de partidas' })).toBeInTheDocument();
    });

    it('takes the Tab key from the open tab into its section on phones', async () => {
      setScreen('phone');
      renderMatch();

      await userEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
      await userEvent.tab();

      expect(screen.getByRole('tabpanel')).toContainElement(document.activeElement as HTMLElement);
    });

    it('orders the tabs as scoreboard, table and history, with the table open', () => {
      setScreen('phone');
      renderMatch();

      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Placar',
        'Mesa',
        'Histórico',
      ]);
      expect(screen.getByRole('tab', { name: 'Mesa' })).toHaveAttribute('aria-selected', 'true');
    });

    it('shows the history in its own tab on phones', async () => {
      setScreen('phone');
      renderMatch();

      await userEvent.click(screen.getByRole('tab', { name: 'Histórico' }));

      expect(screen.getByRole('heading', { name: 'Histórico de partidas' })).toBeInTheDocument();
    });
  });

  describe('when the hand in progress ends', () => {
    const open = buildHand({ index: 1, bids: [1, 0, 1], tricksWon: [1, 1, 1] });
    const past = buildHand({ bids: [1, 0, 1], tricksWon: [1, 1, 1], closedAt: new Date(0) });

    const show = (hands: MatchState['hands'], currentHandId: null | string): void => {
      const status = currentHandId ? MatchStatus.SCORING : MatchStatus.AWAITING;

      state.match = {
        match: buildMatch({ status, currentHandId }),
        hands,
        stale: false,
        error: null,
      };
    };

    // The page reads the match from a live listener, so it renders again by itself.
    const update = (page: ReturnType<typeof renderMatch>): void =>
      page.rerender(
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>,
      );

    const closeHand = (page: ReturnType<typeof renderMatch>): void => {
      show([past, { ...open, closedAt: new Date(1) }], null);
      update(page);
    };

    const expectOpenTab = (name: string): void =>
      expect(screen.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');

    beforeEach(() => {
      setScreen('phone');
      show([past, open], open.id);
    });

    it('goes from the table to the top of the scoreboard on phones', () => {
      const page = renderMatch();

      closeHand(page);

      expectOpenTab('Placar');
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('lets the person go back to the table', async () => {
      const page = renderMatch();

      closeHand(page);
      await userEvent.click(screen.getByRole('tab', { name: 'Mesa' }));
      update(page);

      expectOpenTab('Mesa');
    });

    it('stays on the history', async () => {
      const page = renderMatch();

      await userEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
      closeHand(page);

      expectOpenTab('Histórico');
    });

    it('stays on the table when the hand is discarded', () => {
      const page = renderMatch();

      show([past], null);
      update(page);

      expectOpenTab('Mesa');
    });

    it('stays on the table when the next hand is already dealt', () => {
      const page = renderMatch();

      show([past, { ...open, closedAt: new Date(1) }, buildHand({ index: 2 })], 'hand-2');
      update(page);

      expectOpenTab('Mesa');
    });

    it('keeps the place of the page on wide screens', () => {
      setScreen('wide');

      const page = renderMatch();

      closeHand(page);

      expect(window.scrollTo).not.toHaveBeenCalled();
    });
  });
});

describe('MatchPage on a low battery', () => {
  const OWNER = { id: 'owner-uid', name: 'Ana Souza' };
  const warning = (): HTMLElement | null => screen.queryByText(/^Bateria abaixo de 25%/);

  const setMatch = (status: MatchStatus): void => {
    state.match = { match: buildMatch({ status }), hands: [], stale: false, error: null };
  };

  beforeEach(() => {
    state.user = OWNER;
    state.lowBattery = true;
    setMatch(MatchStatus.AWAITING);
  });

  afterEach(() => {
    state.lowBattery = undefined;
  });

  it('warns the owner of a match in progress', () => {
    renderMatch();

    expect(warning()).toBeInTheDocument();
  });

  it('warns nobody else', () => {
    state.user = USER;
    renderMatch();

    expect(warning()).not.toBeInTheDocument();
  });

  it.each([MatchStatus.PLAYERS_JOINING, MatchStatus.CLOSED])(
    'says nothing while the match is %s',
    (status) => {
      setMatch(status);
      renderMatch();

      expect(warning()).not.toBeInTheDocument();
    },
  );

  it.each([false, undefined])('says nothing when a low battery is %s', (low) => {
    state.lowBattery = low;
    renderMatch();

    expect(warning()).not.toBeInTheDocument();
  });

  it('opens the transfer of the match', async () => {
    renderMatch();
    await userEvent.click(screen.getByRole('button', { name: 'Passar a posse' }));

    expect(screen.getByRole('heading', { name: 'Passar a posse do jogo' })).toBeInTheDocument();
  });

  it('stays dismissed when the owner comes back to the page', async () => {
    const { unmount } = renderMatch('low-battery-visit');

    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(warning()).not.toBeInTheDocument();

    unmount();
    renderMatch('low-battery-visit');

    expect(warning()).not.toBeInTheDocument();
  });

  it('warns again when the battery gets low after recovering', async () => {
    const key = 'low-battery-again';
    const first = renderMatch(key);

    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    first.unmount();

    state.lowBattery = false;
    renderMatch(key).unmount();

    state.lowBattery = true;
    renderMatch(key);

    expect(warning()).toBeInTheDocument();
  });
});
