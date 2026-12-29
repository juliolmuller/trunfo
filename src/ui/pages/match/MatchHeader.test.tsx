import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { isOwner } from '~/domain/permissions';
import { playerOfUser } from '~/domain/players';
import { type Connected } from '~/domain/presence';
import { type User } from '~/domain/types';
import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { FeedbackProvider } from '../../components/Feedback';
import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { AppBarActionsProvider, AppBarActionsSlot } from '../../layout/AppBarActions';
import { MatchHeader } from './MatchHeader';

vi.mock('~/data/hooks', () => ({ useMyMatches: () => ({ matches: [], error: null }) }));
vi.mock('~/data/matches', () => ({}));

const realMatchMedia = window.matchMedia;

const OWNER: User = { id: 'owner', name: 'Ana', photoURL: null, accountPhotoURL: null };
const PLAYER: User = { id: 'player', name: 'Bruno', photoURL: null, accountPhotoURL: null };
const OUTSIDER: User = { id: 'outsider', name: 'Caio', photoURL: null, accountPhotoURL: null };

function renderHeader(
  user: null | User,
  screenSize: 'phone' | 'wide' = 'phone',
  connected: Connected | null = null,
  { playerActive = true }: { playerActive?: boolean } = {},
): void {
  // A wide screen comes with a mouse, so the keyboard hints show there.
  window.matchMedia = (query: string) =>
    Object.defineProperty(realMatchMedia(query), 'matches', {
      value: query.includes(screenSize === 'phone' ? 'max-width' : 'pointer: fine'),
    });

  const base = buildMatch({ owner: OWNER.id });
  const match = {
    ...base,
    players: base.players.map((player, index) =>
      index === 0
        ? { ...player, active: playerActive, kind: 'user' as const, userId: PLAYER.id }
        : player,
    ),
  };
  const owner = isOwner(match, user?.id);

  renderWithTheme(
    <MemoryRouter>
      <FeedbackProvider>
        <AppBarActionsProvider>
          <header>
            <AppBarActionsSlot />
          </header>
          <main>
            <KeyboardProvider>
              <MatchHeader
                connected={connected}
                tableShown
                onShowTable={() => undefined}
                view={{
                  match,
                  hands: [],
                  currentHand: null,
                  user,
                  me: playerOfUser(match, user?.id),
                  isOwner: owner,
                  canManage: owner,
                  rows: [],
                  playerById: () => undefined,
                }}
              />
            </KeyboardProvider>
          </main>
        </AppBarActionsProvider>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

const shareIn = (landmark: 'banner' | 'main'): HTMLElement | null =>
  within(screen.getByRole(landmark)).queryByRole('button', { name: 'Compartilhar' });

const shortcuts = (): HTMLElement | null => screen.queryByRole('button', { name: 'Atalhos' });

afterEach(() => {
  window.matchMedia = realMatchMedia;
  localStorage.clear();
});

describe('MatchHeader', () => {
  describe('on a phone', () => {
    it.each([
      ['the owner', OWNER],
      ['a player', PLAYER],
      ['a signed-in spectator', OUTSIDER],
    ])('shares from the top bar only, for %s', (_, user) => {
      renderHeader(user);

      expect(shareIn('banner')).toBeInTheDocument();
      expect(shareIn('main')).not.toBeInTheDocument();
    });

    it('copies the link from the top bar', async () => {
      const person = userEvent.setup();

      renderHeader(PLAYER);
      await person.click(shareIn('banner')!);

      expect(await screen.findByText('Link copiado!')).toBeInTheDocument();
      expect(await navigator.clipboard.readText()).toBe(
        `${window.location.origin}/matches/match-1`,
      );
    });

    it('still shares with the L key', async () => {
      const person = userEvent.setup();

      renderHeader(PLAYER);
      await person.keyboard('l');

      expect(await screen.findByText('Link copiado!')).toBeInTheDocument();
      expect(await navigator.clipboard.readText()).toBe(
        `${window.location.origin}/matches/match-1`,
      );
    });
  });

  describe('on a wide screen', () => {
    it.each([
      ['the owner', OWNER],
      ['a player', PLAYER],
      ['a signed-in spectator', OUTSIDER],
    ])('shares beside the title, for %s', (_, user) => {
      renderHeader(user, 'wide');

      expect(shareIn('main')).toBeInTheDocument();
      expect(shareIn('banner')).not.toBeInTheDocument();
    });
  });

  describe('without an account', () => {
    it.each(['phone', 'wide'] as const)('has nothing to share with, on a %s screen', (size) => {
      renderHeader(null, size);

      expect(screen.queryByRole('button', { name: 'Compartilhar' })).not.toBeInTheDocument();
    });
  });

  describe('the shortcuts', () => {
    it.each([
      ['the owner, even without playing', OWNER],
      ['a player', PLAYER],
    ])('show to %s', (_, user) => {
      renderHeader(user, 'wide');

      expect(shortcuts()).toBeInTheDocument();
      expect(shareIn('main')).toHaveAttribute('aria-keyshortcuts', 'L');
    });

    it.each([
      ['a signed-in spectator', OUTSIDER],
      ['a signed-out spectator', null],
    ])('stay hidden from %s', (_, user) => {
      renderHeader(user, 'wide');

      expect(shortcuts()).not.toBeInTheDocument();
    });

    it('stay hidden from a player who left the table', () => {
      renderHeader(PLAYER, 'wide', null, { playerActive: false });

      expect(shortcuts()).not.toBeInTheDocument();
    });

    it('stay hidden from a spectator whose device has them off', () => {
      localStorage.setItem('trunfo.keyboard.shortcuts', 'false');
      renderHeader(OUTSIDER, 'wide');

      expect(shortcuts()).not.toBeInTheDocument();
    });

    it.each([
      ['a signed-in spectator', OUTSIDER],
      ['a signed-out spectator', null],
    ])('do nothing for %s', async (_, user) => {
      const person = userEvent.setup();

      await navigator.clipboard.writeText('untouched');
      renderHeader(user, 'wide');
      await person.keyboard('l?');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByText('Link copiado!')).not.toBeInTheDocument();
      expect(await navigator.clipboard.readText()).toBe('untouched');
    });

    it('leave no key on the share button of a spectator', () => {
      renderHeader(OUTSIDER, 'wide');

      expect(shareIn('main')).not.toHaveAttribute('aria-keyshortcuts');
    });
  });

  describe('who is connected', () => {
    it.each([
      ['the owner', OWNER],
      ['a signed-out spectator', null],
    ])('shows to %s', (_, user) => {
      renderHeader(user, 'phone', { players: 3, spectators: 2 });

      expect(screen.getByText('Conectados: 3 jogadores · 2 observadores')).toBeInTheDocument();
    });

    it.each([
      [{ players: 1, spectators: 0 }, 'Conectados: 1 jogador · nenhum observador'],
      [{ players: 0, spectators: 1 }, 'Conectados: nenhum jogador · 1 observador'],
    ])('reads well for %j', (connected, text) => {
      renderHeader(null, 'phone', connected);

      expect(screen.getByText(text)).toBeInTheDocument();
    });

    it('leaves only its room while unknown, so the page never jumps', () => {
      renderHeader(OWNER);

      expect(screen.getByText(/^Conectados/)).not.toBeVisible();
    });
  });
});
