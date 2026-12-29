import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deleteMatch, setStatus, StaleHandError } from '~/data/matches';
import { MAX_PLAYERS } from '~/domain/settings';
import { MatchStatus } from '~/domain/types';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { OwnerMenu } from './OwnerMenu';
import { type MatchView } from './types';

vi.mock('~/data/firebase', () => ({ auth: { onAuthStateChanged: vi.fn() }, db: {} }));
vi.mock('~/data/matches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  deleteMatch: vi.fn(),
  setStatus: vi.fn(),
}));

/**
 * Shows `element` on the page of a match, with a home page to go to.
 */
function renderInMatch(element: ReactElement): void {
  renderWithTheme(
    <MemoryRouter initialEntries={['/matches/m1']}>
      <Routes>
        <Route path="/" element={<h1>Início</h1>} />
        <Route path="/matches/:matchId" element={element} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('OwnerMenu', () => {
  const view: MatchView = {
    canManage: true,
    currentHand: null,
    hands: [],
    isOwner: true,
    match: buildMatch(),
    me: null,
    playerById: () => undefined,
    rows: [],
    user: null,
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('opens below the button, aligned to its right edge', () => {
    renderInMatch(<OwnerMenu view={view} onShowTable={vi.fn()} />);

    const button = screen.getByRole('button', { name: 'Ações do dono do jogo' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });

  describe('changing the status by hand', () => {
    const openMenu = async (): Promise<void> => {
      renderInMatch(
        <KeyboardProvider>
          <OwnerMenu view={view} onShowTable={vi.fn()} />
        </KeyboardProvider>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
    };

    it('is marked as a development tool on the development server', async () => {
      await openMenu();

      const item = screen.getByRole('menuitem', { name: /Mudar status/ });

      expect(within(item).getByText('Dev')).toBeInTheDocument();
    });

    it('is not in the menu of the built app', async () => {
      vi.stubEnv('DEV', false);
      await openMenu();

      expect(screen.getByRole('menuitem', { name: /Encerrar o jogo/ })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: /Mudar status/ })).not.toBeInTheDocument();
    });

    it('does not open with S in the built app', async () => {
      vi.stubEnv('DEV', false);
      await openMenu();
      await userEvent.keyboard('{Escape}s');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('closing the match', () => {
    const warning = /A partida 3 ainda não terminou e não vai contar no placar/;

    const askToClose = async (hand: MatchView['currentHand']): Promise<void> => {
      renderInMatch(<OwnerMenu view={{ ...view, currentHand: hand }} onShowTable={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Encerrar o jogo' }));
    };

    it('warns that the hand in progress will not count', async () => {
      await askToClose(buildHand({ index: 2 }));

      expect(screen.getByRole('dialog')).toHaveTextContent(warning);
    });

    it('gives no such warning between hands', async () => {
      await askToClose(null);

      expect(screen.getByRole('dialog')).toHaveTextContent('Encerrar o jogo?');
      expect(screen.getByRole('dialog')).not.toHaveTextContent(warning);
    });
  });

  describe('deleting the match', () => {
    const closed = buildMatch({ name: 'Natal', status: MatchStatus.CLOSED, handsPlayed: 2 });

    const askToDelete = async (): Promise<void> => {
      renderInMatch(<OwnerMenu view={{ ...view, match: closed }} onShowTable={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Excluir o jogo' }));
    };

    beforeEach(() => {
      vi.mocked(deleteMatch).mockReset().mockResolvedValue();
    });

    it('is not in the menu before the match is closed', async () => {
      renderInMatch(<OwnerMenu view={view} onShowTable={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));

      expect(screen.queryByRole('menuitem', { name: 'Excluir o jogo' })).not.toBeInTheDocument();
    });

    it('asks first, naming the match, with the way out in focus', async () => {
      await askToDelete();

      expect(screen.getByRole('dialog')).toHaveTextContent('Natal some para todo mundo');
      expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
      expect(deleteMatch).not.toHaveBeenCalled();
    });

    it('goes to the home page once it is deleted', async () => {
      await askToDelete();
      await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));

      expect(deleteMatch).toHaveBeenCalledWith(closed.id, {
        status: MatchStatus.CLOSED,
        currentHandId: closed.currentHandId,
        handsPlayed: 2,
      });
      expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument();
    });

    it('deletes the match as it was on asking, and asks again once it changed', async () => {
      const page = (handId: string): ReactElement => (
        <MemoryRouter>
          <OwnerMenu
            view={{ ...view, match: { ...closed, currentHandId: handId, handsPlayed: 0 } }}
            onShowTable={vi.fn()}
          />
        </MemoryRouter>
      );
      const askAndUpdate = async (update?: () => void): Promise<void> => {
        await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
        await userEvent.click(screen.getByRole('menuitem', { name: 'Excluir o jogo' }));
        update?.();
        await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
      };

      vi.spyOn(console, 'error').mockReturnValue();
      vi.mocked(deleteMatch).mockRejectedValueOnce(new StaleHandError('changed'));

      const { rerender } = renderWithTheme(page('h1'));

      await askAndUpdate(() => rerender(<ThemeProvider theme={theme}>{page('h2')}</ThemeProvider>));
      expect(deleteMatch).toHaveBeenLastCalledWith(
        closed.id,
        expect.objectContaining({ currentHandId: 'h1' }),
      );

      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
      await askAndUpdate();
      expect(deleteMatch).toHaveBeenLastCalledWith(
        closed.id,
        expect.objectContaining({ currentHandId: 'h2' }),
      );
    });

    it('stays on the match when it could not be deleted', async () => {
      vi.spyOn(console, 'error').mockReturnValue();
      vi.mocked(deleteMatch).mockRejectedValue(new Error('offline'));
      await askToDelete();
      await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));

      expect(screen.getByRole('dialog', { name: 'Excluir o jogo?' })).toBeInTheDocument();
    });
  });

  describe('going back a phase', () => {
    const onShowTable = vi.fn();
    const labels = ['Corrigir palpites', 'Retomar partida'];

    const openMenu = async (status: MatchStatus): Promise<void> => {
      const match = buildMatch({ status, currentHandId: 'h0' });

      renderInMatch(<OwnerMenu view={{ ...view, match }} onShowTable={onShowTable} />);
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
    };

    const shownLabels = (): string[] =>
      labels.filter((name) => screen.queryByRole('menuitem', { name }));

    beforeEach(() => {
      vi.mocked(setStatus).mockReset().mockResolvedValue();
      onShowTable.mockReset();
    });

    it.each([
      ['Corrigir palpites', MatchStatus.PLAYING, MatchStatus.BIDDING],
      ['Retomar partida', MatchStatus.SCORING, MatchStatus.PLAYING],
      ['Retomar partida', MatchStatus.PLAYERS_JOINING, MatchStatus.BIDDING],
      ['Retomar partida', MatchStatus.AWAITING, MatchStatus.BIDDING],
    ])('offers only "%s" while the match is %s', async (name, status, previous) => {
      await openMenu(status);
      expect(shownLabels()).toEqual([name]);
      await userEvent.click(screen.getByRole('menuitem', { name }));

      expect(setStatus).toHaveBeenCalledExactlyOnceWith('match-1', previous, {
        status,
        currentHandId: 'h0',
        handsPlayed: 0,
      });
      expect(onShowTable).toHaveBeenCalledOnce();
    });

    it.each([MatchStatus.BIDDING, MatchStatus.CLOSED])(
      'offers neither while the match is %s',
      async (status) => {
        await openMenu(status);

        expect(screen.getByRole('menuitem', { name: 'Passar a posse' })).toBeInTheDocument();
        expect(shownLabels()).toEqual([]);
      },
    );
  });

  describe('when managing the players', () => {
    const onShowTable = vi.fn();

    const openMenu = async (status: MatchStatus): Promise<void> => {
      const match = buildMatch({ status, handsPlayed: 2 });

      renderInMatch(<OwnerMenu view={{ ...view, match }} onShowTable={onShowTable} />);
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
    };

    beforeEach(() => {
      vi.mocked(setStatus).mockReset().mockResolvedValue();
      onShowTable.mockReset();
    });

    it('moves the match back to receiving players', async () => {
      await openMenu(MatchStatus.AWAITING);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Gerenciar jogadores' }));

      expect(setStatus).toHaveBeenCalledExactlyOnceWith('match-1', MatchStatus.PLAYERS_JOINING, {
        status: MatchStatus.AWAITING,
        currentHandId: null,
        handsPlayed: 2,
      });
      expect(onShowTable).toHaveBeenCalledOnce();
    });

    it('stays where it is when the match moved on meanwhile', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(setStatus).mockRejectedValue(new StaleHandError('stale'));
      await openMenu(MatchStatus.AWAITING);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Gerenciar jogadores' }));

      expect(onShowTable).not.toHaveBeenCalled();
    });

    it.each([
      MatchStatus.PLAYERS_JOINING,
      MatchStatus.BIDDING,
      MatchStatus.PLAYING,
      MatchStatus.SCORING,
      MatchStatus.CLOSED,
    ])('has no such option while the match is %s', async (status) => {
      await openMenu(status);

      expect(screen.getByRole('menuitem', { name: 'Passar a posse' })).toBeInTheDocument();
      expect(
        screen.queryByRole('menuitem', { name: 'Gerenciar jogadores' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('from the keyboard', () => {
    const onShowTable = vi.fn();
    const awaiting = { ...view, match: buildMatch({ status: MatchStatus.AWAITING }) };

    const show = (shown = view): void => {
      renderInMatch(
        <KeyboardProvider>
          <OwnerMenu view={shown} onShowTable={onShowTable} />
        </KeyboardProvider>,
      );
    };

    beforeEach(() => {
      vi.mocked(setStatus).mockReset().mockResolvedValue();
      onShowTable.mockReset();
    });

    it('goes to the players between hands with J', async () => {
      show(awaiting);
      await userEvent.keyboard('j');

      expect(setStatus).toHaveBeenCalledExactlyOnceWith(
        'match-1',
        MatchStatus.PLAYERS_JOINING,
        expect.objectContaining({ status: MatchStatus.AWAITING }),
      );
      expect(onShowTable).toHaveBeenCalledOnce();
    });

    it('ignores J while the match is already going to the players', async () => {
      vi.mocked(setStatus).mockReturnValue(new Promise(() => undefined));
      show(awaiting);
      await userEvent.keyboard('jj');

      expect(setStatus).toHaveBeenCalledOnce();
    });

    it('goes to the players with J at a full table too', async () => {
      const players = Array.from({ length: MAX_PLAYERS }, (_, seat) =>
        buildPlayer({ id: `p${seat}`, seat }),
      );

      show({ ...awaiting, match: { ...awaiting.match, players } });
      await userEvent.keyboard('j');

      expect(setStatus).toHaveBeenCalledOnce();
    });

    it.each([
      ['c', 'Configurações do jogo'],
      ['s', /Mudar o status do jogo/],
      ['e', 'Encerrar o jogo?'],
    ])('opens its window with %s', async (key, title) => {
      show();
      await userEvent.keyboard(key);

      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    });

    it('takes the letters shown in the menu while it is open', async () => {
      show();
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
      await userEvent.keyboard('s');

      expect(screen.getByRole('heading', { name: /Mudar o status do jogo/ })).toBeInTheDocument();
    });

    it('opens nothing once the match is closed', async () => {
      show({ ...view, match: buildMatch({ status: MatchStatus.CLOSED }) });
      await userEvent.keyboard('cse');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
