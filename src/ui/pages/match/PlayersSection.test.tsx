import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { moveSeat, renamePlayer, setGuestAvatar, setStartingScore } from '~/data/matches';
import { MatchStatus } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { PlayersSection } from './PlayersSection';
import { type MatchView } from './types';

vi.mock('~/data/matches', () => ({
  addGuest: vi.fn(),
  HandInProgressError: class extends Error {},
  moveSeat: vi.fn(() => Promise.resolve()),
  PlayersNotJoiningError: class extends Error {},
  rejoinPlayer: vi.fn(),
  removePlayer: vi.fn(),
  renamePlayer: vi.fn(() => Promise.resolve()),
  SeatMoveInProgressError: class extends Error {},
  setGuestAvatar: vi.fn(() => Promise.resolve()),
  setStartingScore: vi.fn(() => Promise.resolve()),
}));

describe('PlayersSection', () => {
  const ana = buildPlayer({ id: 'ana', name: 'Ana', seat: 1 });
  const bia = buildPlayer({ id: 'bia', name: 'Bia', seat: 2 });
  const caio = buildPlayer({ id: 'caio', name: 'Caio', seat: 3 });
  const match = buildMatch({
    owner: 'owner-uid',
    players: [ana, bia, caio],
    status: MatchStatus.PLAYERS_JOINING,
  });
  const view: MatchView = {
    canManage: true,
    currentHand: null,
    hands: [],
    isOwner: true,
    match,
    me: null,
    playerById: (playerId) => match.players.find((player) => player.id === playerId),
    rows: [],
    user: null,
  };

  beforeEach(() => {
    vi.mocked(moveSeat).mockClear();
    vi.mocked(renamePlayer).mockClear();
  });

  it('moves a player with the menu actions, without dragging', async () => {
    renderWithTheme(<PlayersSection view={view} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Caio' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Mover para cima' }));

    await waitFor(() =>
      expect(vi.mocked(moveSeat).mock.lastCall?.slice(0, 4)).toEqual([
        'match-1',
        [ana, bia, caio],
        'caio',
        1,
      ]),
    );
  });

  describe('the menu of a player', () => {
    const openMenu = (name: string): HTMLElement[] => {
      fireEvent.click(screen.getByRole('button', { name: `Mais opções: ${name}` }));

      return Array.from(screen.getByRole('menu').children) as HTMLElement[];
    };
    const labels = (entries: HTMLElement[]): Array<null | string> =>
      entries.map((entry) => (entry.matches('[role="menuitem"]') ? entry.textContent : '---'));

    it('groups editing, moving and removing', () => {
      renderWithTheme(<PlayersSection view={view} />);

      expect(labels(openMenu('Bia'))).toEqual([
        'Renomear',
        'Mudar avatar',
        '---',
        'Mover para cima',
        'Mover para baixo',
        '---',
        'Tirar da mesa',
      ]);
    });

    it('keeps the starting score of a late joiner with the editing actions', () => {
      const duda = buildPlayer({ id: 'duda', lateJoiner: true, name: 'Duda', seat: 4 });

      renderWithTheme(
        <PlayersSection
          view={{ ...view, match: { ...match, players: [...match.players, duda] } }}
        />,
      );

      const entries = openMenu('Duda');

      expect(labels(entries).slice(0, 4)).toEqual([
        'Renomear',
        'Mudar avatar',
        'Ajustar pontuação inicial',
        '---',
      ]);
    });

    it('shows an icon on every action', () => {
      const duda = buildPlayer({ id: 'duda', lateJoiner: true, name: 'Duda', seat: 4 });

      renderWithTheme(
        <PlayersSection
          view={{ ...view, match: { ...match, players: [...match.players, duda] } }}
        />,
      );
      openMenu('Duda');

      for (const item of screen.getAllByRole('menuitem')) {
        expect(item.querySelector('svg')).toBeInTheDocument();
      }
    });

    it('explains why a player cannot leave during a hand', () => {
      renderWithTheme(
        <PlayersSection
          view={{
            ...view,
            match: { ...match, currentHandId: 'hand-1', status: MatchStatus.BIDDING },
          }}
        />,
      );
      openMenu('Bia');

      const remove = screen.getByRole('menuitem', { name: /^Tirar da mesa/ });

      expect(remove).toHaveAttribute('aria-disabled', 'true');
      expect(remove).toHaveTextContent('Só dá para tirar alguém entre uma partida e outra.');
    });

    it('only offers to bring back a player who left, without dividers', () => {
      const duda = buildPlayer({ active: false, id: 'duda', name: 'Duda', seat: 4 });

      renderWithTheme(
        <PlayersSection
          view={{ ...view, match: { ...match, players: [...match.players, duda] } }}
        />,
      );

      expect(labels(openMenu('Duda'))).toEqual(['Voltar para a mesa']);
      expect(screen.getByRole('menuitem').querySelector('svg')).toBeInTheDocument();
    });
  });

  it('disables the move actions at the ends of the list', async () => {
    renderWithTheme(<PlayersSection view={view} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Ana' }));
    expect(screen.getByRole('menuitem', { name: 'Mover para cima' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('menuitem', { name: 'Mover para baixo' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  describe('renaming a player', () => {
    const openDialog = async (): Promise<HTMLElement> => {
      renderWithTheme(<PlayersSection view={view} />);
      fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Bia' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Renomear' }));

      return screen.findByRole('dialog');
    };

    it('saves the typed name with Enter, then closes', async () => {
      const user = userEvent.setup();
      const dialog = await openDialog();
      const field = within(dialog).getByRole('textbox', { name: 'Nome do jogador' });

      await user.clear(field);
      await user.type(field, 'Beatriz{Enter}');

      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(renamePlayer).toHaveBeenCalledExactlyOnceWith('match-1', bia, 'Beatriz');
    });

    it('ignores Enter while the name is blank', async () => {
      const user = userEvent.setup();
      const dialog = await openDialog();
      const field = within(dialog).getByRole('textbox', { name: 'Nome do jogador' });

      await user.clear(field);
      await user.type(field, ' {Enter}');

      expect(renamePlayer).not.toHaveBeenCalled();
      expect(dialog).toBeInTheDocument();
    });

    it('counts a held Enter as one press, in the dialog and back on the menu button', async () => {
      const dialog = await openDialog();
      const field = within(dialog).getByRole('textbox', { name: 'Nome do jogador' });
      const button = screen.getByRole('button', { name: 'Mais opções: Bia', hidden: true });

      // `fireEvent` returns false when the browser is kept from acting on the key.
      for (const element of [field, button]) {
        expect(fireEvent.keyDown(element, { key: 'Enter' })).toBe(true);
        expect(fireEvent.keyDown(element, { key: 'Enter', repeat: true })).toBe(false);
      }
    });
  });

  describe('setting the starting score of a late joiner', () => {
    const late = buildPlayer({ id: 'late', name: 'Léo', lateJoiner: true });

    const openField = async (): Promise<HTMLElement> => {
      renderWithTheme(
        <PlayersSection view={{ ...view, match: { ...view.match, players: [late] } }} />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Mais opções: Léo' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Ajustar pontuação inicial' }));

      return screen.findByRole('spinbutton');
    };

    it('saves with Enter', async () => {
      const field = await openField();

      await userEvent.clear(field);
      await userEvent.type(field, '-10{Enter}');

      expect(setStartingScore).toHaveBeenCalledExactlyOnceWith('match-1', late, -10);
    });

    it('does not save with the Enter still held from the menu', async () => {
      const field = await openField();

      expect(fireEvent.keyDown(field, { key: 'Enter', repeat: true })).toBe(false);
    });
  });

  describe("changing a guest's avatar", () => {
    const openMenu = (name: string): void => {
      fireEvent.click(screen.getByRole('button', { name: `Mais opções: ${name}` }));
    };

    it('saves the generated avatar the owner picks, then closes', async () => {
      renderWithTheme(<PlayersSection view={view} />);
      openMenu('Bia');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Mudar avatar' }));

      const dialog = await screen.findByRole('dialog', { name: 'Avatar de Bia' });

      expect(within(dialog).getByRole('radio', { name: 'Iniciais do nome' })).toBeChecked();
      expect(within(dialog).getByRole('button', { name: 'Salvar' })).toBeDisabled();

      fireEvent.click(within(dialog).getByRole('radio', { name: 'Avatar 2' }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));

      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(setGuestAvatar).toHaveBeenCalledWith(
        'match-1',
        bia,
        expect.stringMatching(/^https:\/\/api\.dicebear\.com\/10\.x\/thumbs\/svg\?seed=/),
      );
    });

    it('is not offered for a player with an account', () => {
      const duda = buildPlayer({ id: 'duda', kind: 'user', name: 'Duda', seat: 4 });

      renderWithTheme(
        <PlayersSection
          view={{ ...view, match: { ...match, players: [...match.players, duda] } }}
        />,
      );
      openMenu('Duda');

      expect(screen.getByRole('menuitem', { name: 'Renomear' })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: 'Mudar avatar' })).not.toBeInTheDocument();
    });
  });

  it('opens the menu of a player below its button, aligned to the right edge', () => {
    renderWithTheme(<PlayersSection view={view} />);

    const button = screen.getByRole('button', { name: 'Mais opções: Bia' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });

  describe('adding a player with J', () => {
    const show = (): void => {
      Element.prototype.scrollIntoView = vi.fn();
      renderWithTheme(
        <KeyboardProvider>
          <PlayersSection view={view} collapsible />
        </KeyboardProvider>,
      );
    };

    it('unfolds the section and goes to the name, without typing the letter', async () => {
      show();
      await userEvent.keyboard('j');

      const field = screen.getByRole('textbox', { name: 'Nome do jogador' });

      expect(field).toHaveFocus();
      expect(field).toHaveValue('');
    });

    it('leaves the field with Escape', async () => {
      show();
      await userEvent.keyboard('jJoana{Escape}');

      expect(screen.getByRole('textbox', { name: 'Nome do jogador' })).not.toHaveFocus();
    });
  });
});
