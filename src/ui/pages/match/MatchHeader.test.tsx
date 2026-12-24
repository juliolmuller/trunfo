import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { isOwner } from '~/domain/permissions';
import { playerOfUser } from '~/domain/players';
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

function renderHeader(user: null | User, screenSize: 'phone' | 'wide' = 'phone'): void {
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
    <FeedbackProvider>
      <AppBarActionsProvider>
        <header>
          <AppBarActionsSlot />
        </header>
        <main>
          <KeyboardProvider>
            <MatchHeader
              tableShown
              onManagePlayers={() => undefined}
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
    </FeedbackProvider>,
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
});
