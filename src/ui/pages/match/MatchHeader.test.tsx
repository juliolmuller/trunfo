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
): void {
  window.matchMedia = (query: string) =>
    Object.defineProperty(realMatchMedia(query), 'matches', {
      value: screenSize === 'phone' && query.includes('max-width'),
    });

  const base = buildMatch({ owner: OWNER.id });
  const match = {
    ...base,
    players: base.players.map((player, index) =>
      index === 0 ? { ...player, kind: 'user' as const, userId: PLAYER.id } : player,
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

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe('MatchHeader', () => {
  describe('on a phone', () => {
    it.each([
      ['the owner', OWNER],
      ['a player', PLAYER],
      ['a signed-in spectator', OUTSIDER],
      ['a signed-out spectator', null],
    ])('shares from the top bar only, for %s', (_, user) => {
      renderHeader(user);

      expect(shareIn('banner')).toBeInTheDocument();
      expect(shareIn('main')).not.toBeInTheDocument();
    });

    it('copies the link from the top bar', async () => {
      const person = userEvent.setup();

      renderHeader(null);
      await person.click(shareIn('banner')!);

      expect(await screen.findByText('Link copiado!')).toBeInTheDocument();
      expect(await navigator.clipboard.readText()).toBe(
        `${window.location.origin}/matches/match-1`,
      );
    });

    it('still shares with the L key', async () => {
      const person = userEvent.setup();

      renderHeader(null);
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
      ['a spectator', null],
    ])('shares beside the title, for %s', (_, user) => {
      renderHeader(user, 'wide');

      expect(shareIn('main')).toBeInTheDocument();
      expect(shareIn('banner')).not.toBeInTheDocument();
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
