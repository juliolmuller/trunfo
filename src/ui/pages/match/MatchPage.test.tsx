import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type MatchState } from '~/data/hooks';
import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { ROW_HEIGHT, stubRowMotion } from '~/test/rowMotion';
import { theme } from '~/ui/theme/theme';

import { MatchPage } from './MatchPage';

const USER = { id: 'u2', name: 'Bruno Lima' };

const state = vi.hoisted(() => ({
  blocked: false,
  takingOver: false,
  takeOver: vi.fn(),
  lowBattery: undefined as boolean | undefined,
  user: undefined as { id: string; name: string } | null | undefined,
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
  useSingleInstance: () => ({
    blocked: state.blocked,
    takeOver: state.takeOver,
    takingOver: state.takingOver,
  }),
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
  describe('when the match is open in another instance', () => {
    beforeEach(() => {
      state.blocked = true;
    });

    afterEach(() => {
      state.blocked = false;
      state.takingOver = false;
    });

    it('asks where to use it, in place of the page', async () => {
      state.takeOver.mockClear();
      state.match = { match: OFFERED, hands: [], stale: false, error: null };
      renderMatch();

      expect(
        screen.getByRole('dialog', { name: 'Este jogo está aberto em outro lugar' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/');

      await userEvent.click(screen.getByRole('button', { name: 'Usar aqui' }));
      expect(state.takeOver).toHaveBeenCalledTimes(1);
    });

    it('waits, still blocked, while it takes over', () => {
      state.takingOver = true;
      state.match = { match: OFFERED, hands: [], stale: false, error: null };
      renderMatch();

      expect(screen.getByRole('button', { name: /Usar aqui/ })).toBeDisabled();
      expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    });
  });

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
      state.match = {
        ...state.match,
        match: { ...OFFERED, status: MatchStatus.BIDDING, currentHandId: 'hand-0' },
        hands: undefined,
      };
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

  it('moves the players when they come back from correcting a hand on its page', async () => {
    setScreen('phone');

    const motion = stubRowMotion();
    const match = buildMatch({ status: MatchStatus.AWAITING });
    const correct = (tricksWon: number[]): void => {
      const hand = buildHand({ bids: [3, 0, 3], tricksWon, closedAt: new Date(0) });

      state.match = { match, hands: [hand], stale: false, error: null };
    };

    correct([3, 0, 0]);

    const page = renderMatch('correction');

    await userEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
    page.unmount();

    correct([0, 0, 3]);
    renderMatch('correction');
    await userEvent.click(screen.getByRole('tab', { name: 'Placar' }));

    expect(motion.moves()).toEqual({
      'Player 1': -2 * ROW_HEIGHT,
      'Player 3': 2 * ROW_HEIGHT,
    });
  });

  describe('when a hand ends on a phone', () => {
    it('opens the scoreboard with the players on the way to their new places', () => {
      setScreen('phone');

      const motion = stubRowMotion();
      const match = buildMatch({ status: MatchStatus.SCORING, currentHandId: 'hand-0' });
      const hand = { bids: [0, 0, 3], tricksWon: [0, 0, 3] };
      const page = (): ReactElement => (
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={[{ key: 'hand-end', pathname: '/matches/match-1' }]}>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      // The owner is at the table.
      state.user = { id: match.owner, name: 'Ana' };
      state.match = { match, hands: [buildHand(hand)], stale: false, error: null };

      const visit = render(page());

      expect(screen.getByRole('tab', { name: 'Mesa' })).toHaveAttribute('aria-selected', 'true');

      state.match = {
        ...state.match,
        match: { ...match, status: MatchStatus.AWAITING, currentHandId: null },
        hands: [buildHand({ ...hand, closedAt: new Date(0) })],
      };
      visit.rerender(page());

      expect(screen.getByRole('tab', { name: 'Placar' })).toHaveAttribute('aria-selected', 'true');
      expect(motion.moves()).toEqual({
        'Player 1': -ROW_HEIGHT,
        'Player 2': -ROW_HEIGHT,
        'Player 3': 2 * ROW_HEIGHT,
      });
    });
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

  describe('between hands and while the results come in', () => {
    const PLAYERS = [
      buildPlayer({ seat: 1 }),
      buildPlayer({ seat: 2, kind: 'user', userId: USER.id }),
      buildPlayer({ seat: 3 }),
    ];
    const past = buildHand({ bids: [1, 0, 1], tricksWon: [1, 1, 1], closedAt: new Date(0) });
    const open = buildHand({ index: 1, bids: [1, 0, 1], tricksWon: [1, null, null] });
    const scoreboard = (): HTMLElement | null =>
      screen.queryByRole('table', { name: 'Placar acumulado do jogo' });

    const show = (status: MatchStatus, hands: MatchState['hands'], playing = false): void => {
      state.match = {
        match: buildMatch({
          currentHandId: hands?.find((hand) => hand.closedAt === null)?.id ?? null,
          status,
          ...(playing && { players: PLAYERS }),
        }),
        hands,
        stale: false,
        error: null,
      };
    };

    describe('for someone who is not at the table', () => {
      it.each(['phone', 'wide'] as const)(
        'shows only the scoreboard before the first hand on a %s screen',
        (size) => {
          setScreen(size);
          show(MatchStatus.AWAITING, []);
          renderMatch();

          expect(scoreboard()).toBeInTheDocument();
          expect(screen.queryByText('Primeira partida')).not.toBeInTheDocument();
          expect(screen.queryByRole('tab')).not.toBeInTheDocument();
          expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
        },
      );

      it('shows the same when signed out', () => {
        state.user = null;
        setScreen('phone');
        show(MatchStatus.AWAITING, []);
        renderMatch();

        expect(scoreboard()).toBeInTheDocument();
        expect(screen.queryByText('Primeira partida')).not.toBeInTheDocument();
      });

      it.each(['phone', 'wide'] as const)(
        'keeps the results coming in out of a %s screen',
        (size) => {
          setScreen(size);
          show(MatchStatus.SCORING, [past, open]);
          renderMatch();

          expect(scoreboard()).toBeInTheDocument();
          expect(screen.queryByRole('list', { name: 'Resultados' })).not.toBeInTheDocument();
        },
      );

      it('offers the scoreboard and the history on phones, once there is one', () => {
        setScreen('phone');
        show(MatchStatus.AWAITING, [past]);
        renderMatch();

        expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
          'Placar',
          'Histórico',
        ]);
        expect(screen.getByRole('tab', { name: 'Placar' })).toHaveAttribute(
          'aria-selected',
          'true',
        );
      });

      it('shows the history beside the scoreboard on wide screens, once there is one', () => {
        setScreen('wide');
        show(MatchStatus.SCORING, [past, open]);
        renderMatch();

        expect(screen.getByRole('complementary')).toContainElement(scoreboard());
        expect(screen.getByRole('heading', { name: 'Histórico de partidas' })).toBeInTheDocument();
      });

      it('goes back to the table on phones with the bids of the next hand', () => {
        setScreen('phone');
        show(MatchStatus.SCORING, [past, open]);

        const page = renderMatch();
        const update = (): void =>
          page.rerender(
            <ThemeProvider theme={theme}>
              <MemoryRouter>
                <Routes>
                  <Route path="/matches/:matchId" element={<MatchPage />} />
                </Routes>
              </MemoryRouter>
            </ThemeProvider>,
          );
        const closed = { ...open, closedAt: new Date(1) };

        show(MatchStatus.AWAITING, [past, closed]);
        update();
        expect(scoreboard()).toBeInTheDocument();

        show(MatchStatus.BIDDING, [past, closed, buildHand({ index: 2 })]);
        update();
        expect(screen.getByRole('tab', { name: 'Mesa' })).toHaveAttribute('aria-selected', 'true');
      });
    });

    describe('for a player', () => {
      it('shows the table on phones, with the scoreboard in a tab before the first hand', () => {
        setScreen('phone');
        show(MatchStatus.AWAITING, [], true);
        renderMatch();

        expect(screen.getByText('Aguardando o dono do jogo dar as cartas.')).toBeInTheDocument();
        expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
          'Placar',
          'Mesa',
        ]);
      });

      it('shows the scoreboard beside the table on wide screens before the first hand', () => {
        setScreen('wide');
        show(MatchStatus.AWAITING, [], true);
        renderMatch();

        expect(screen.getByText('Aguardando o dono do jogo dar as cartas.')).toBeInTheDocument();
        expect(screen.getByRole('complementary')).toContainElement(scoreboard());
      });

      it('shows the results coming in', () => {
        setScreen('wide');
        show(MatchStatus.SCORING, [past, open], true);
        renderMatch();

        expect(screen.getByRole('list', { name: 'Resultados' })).toBeInTheDocument();
      });
    });
  });

  describe('when the match is closed', () => {
    const past = buildHand({ bids: [1, 0, 1], tricksWon: [1, 1, 1], closedAt: new Date(0) });
    const board = (): HTMLElement | null =>
      screen.queryByRole('table', { name: 'Placar acumulado do jogo' });
    const podium = (): HTMLElement | null => screen.queryByRole('list', { name: 'Pódio' });

    const show = (status: MatchStatus, hands = [past]): void => {
      state.match = {
        match: buildMatch({
          handsPlayed: hands.filter((hand) => hand.closedAt !== null).length,
          owner: USER.id,
          status,
        }),
        hands,
        stale: false,
        error: null,
      };
    };

    // The page reads the match from a live listener, so it renders again by itself.
    const close = (page: ReturnType<typeof renderMatch>): void => {
      show(MatchStatus.CLOSED);
      page.rerender(
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <Routes>
              <Route path="/matches/:matchId" element={<MatchPage />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>,
      );
    };

    it('shows the podium and the scoreboard in the page on wide screens, without a side panel', () => {
      setScreen('wide');
      show(MatchStatus.CLOSED);
      renderMatch();

      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      expect(podium()).toBeInTheDocument();
      expect(board()).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Histórico de partidas' })).toBeInTheDocument();
    });

    it('opens on the scoreboard on phones, with the podium and without the table', () => {
      setScreen('phone');
      show(MatchStatus.CLOSED);
      renderMatch();

      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Placar',
        'Histórico',
      ]);
      expect(screen.getByRole('tab', { name: 'Placar' })).toHaveAttribute('aria-selected', 'true');
      expect(podium()).toBeInTheDocument();
      expect(board()).toBeInTheDocument();
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('goes from the table to the top of the podium on phones as it closes', () => {
      setScreen('phone');
      show(MatchStatus.AWAITING);

      const page = renderMatch();

      close(page);

      expect(podium()).toBeInTheDocument();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('stays on the history as it closes', async () => {
      setScreen('phone');
      show(MatchStatus.AWAITING);

      const page = renderMatch();

      await userEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
      vi.mocked(window.scrollTo).mockClear();
      close(page);

      expect(screen.getByRole('tab', { name: 'Histórico' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it.each(['phone', 'wide'] as const)(
      'shows only that there are no results on a %s screen when no hand was closed',
      (size) => {
        setScreen(size);
        show(MatchStatus.CLOSED, [buildHand()]);
        renderMatch();

        expect(screen.getByText('Jogo encerrado sem resultados')).toBeInTheDocument();
        expect(screen.queryByRole('tab')).not.toBeInTheDocument();
        expect(board()).not.toBeInTheDocument();
      },
    );
  });

  describe('when the hand in progress ends', () => {
    const open = buildHand({ index: 1, bids: [1, 0, 1], tricksWon: [1, 1, 1] });
    const past = buildHand({ bids: [1, 0, 1], tricksWon: [1, 1, 1], closedAt: new Date(0) });

    const show = (hands: MatchState['hands'], currentHandId: null | string): void => {
      const status = currentHandId ? MatchStatus.SCORING : MatchStatus.AWAITING;

      state.match = {
        match: buildMatch({
          status,
          currentHandId,
          players: [
            buildPlayer({ seat: 1 }),
            buildPlayer({ seat: 2, kind: 'user', userId: USER.id }),
            buildPlayer({ seat: 3 }),
          ],
        }),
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
