import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setStatus, StaleHandError } from '~/data/matches';
import { MAX_PLAYERS } from '~/domain/settings';
import { MatchStatus } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { OwnerMenu } from './OwnerMenu';
import { type MatchView } from './types';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));
vi.mock('~/data/matches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  setStatus: vi.fn(),
}));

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
    vi.restoreAllMocks();
  });

  it('opens below the button, aligned to its right edge', () => {
    renderWithTheme(<OwnerMenu view={view} onManagePlayers={vi.fn()} />);

    const button = screen.getByRole('button', { name: 'Ações do dono do jogo' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });

  describe('when managing the players', () => {
    const onManagePlayers = vi.fn();

    const openMenu = async (status: MatchStatus): Promise<void> => {
      const match = buildMatch({ status, handsPlayed: 2 });

      renderWithTheme(<OwnerMenu view={{ ...view, match }} onManagePlayers={onManagePlayers} />);
      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));
    };

    beforeEach(() => {
      vi.mocked(setStatus).mockReset().mockResolvedValue();
      onManagePlayers.mockReset();
    });

    it('moves the match back to receiving players', async () => {
      await openMenu(MatchStatus.AWAITING);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Gerenciar jogadores' }));

      expect(setStatus).toHaveBeenCalledExactlyOnceWith('match-1', MatchStatus.PLAYERS_JOINING, {
        status: MatchStatus.AWAITING,
        currentHandId: null,
        handsPlayed: 2,
      });
      expect(onManagePlayers).toHaveBeenCalledOnce();
    });

    it('stays where it is when the match moved on meanwhile', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(setStatus).mockRejectedValue(new StaleHandError('stale'));
      await openMenu(MatchStatus.AWAITING);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Gerenciar jogadores' }));

      expect(onManagePlayers).not.toHaveBeenCalled();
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
    const onManagePlayers = vi.fn();
    const awaiting = { ...view, match: buildMatch({ status: MatchStatus.AWAITING }) };

    const show = (shown = view): void => {
      renderWithTheme(
        <KeyboardProvider>
          <OwnerMenu view={shown} onManagePlayers={onManagePlayers} />
        </KeyboardProvider>,
      );
    };

    beforeEach(() => {
      vi.mocked(setStatus).mockReset().mockResolvedValue();
      onManagePlayers.mockReset();
    });

    it('goes to the players between hands with J', async () => {
      show(awaiting);
      await userEvent.keyboard('j');

      expect(setStatus).toHaveBeenCalledExactlyOnceWith(
        'match-1',
        MatchStatus.PLAYERS_JOINING,
        expect.objectContaining({ status: MatchStatus.AWAITING }),
      );
      expect(onManagePlayers).toHaveBeenCalledOnce();
    });

    it('ignores J while the match is already going to the players', async () => {
      vi.mocked(setStatus).mockReturnValue(new Promise(() => undefined));
      show(awaiting);
      await userEvent.keyboard('jj');

      expect(setStatus).toHaveBeenCalledOnce();
    });

    it('ignores J with a full table, which the menu still opens', async () => {
      const players = Array.from({ length: MAX_PLAYERS }, (_, seat) =>
        buildPlayer({ id: `p${seat}`, seat }),
      );

      show({ ...awaiting, match: { ...awaiting.match, players } });
      await userEvent.keyboard('j');

      expect(setStatus).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Ações do dono do jogo' }));

      expect(screen.getByRole('menuitem', { name: 'Gerenciar jogadores' })).toBeInTheDocument();
    });

    it.each([
      ['c', 'Configurações do jogo'],
      ['s', 'Mudar o status do jogo'],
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

      expect(screen.getByRole('heading', { name: 'Mudar o status do jogo' })).toBeInTheDocument();
    });

    it('opens nothing once the match is closed', async () => {
      show({ ...view, match: buildMatch({ status: MatchStatus.CLOSED }) });
      await userEvent.keyboard('cse');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
