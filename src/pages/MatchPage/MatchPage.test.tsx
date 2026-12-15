import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Location, MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuth, useMatch } from '~/helpers';
import { type Match, MatchStatus, type User } from '~/models';
import { buildAuthValue, buildMatchValue } from '~/test/context-mocks';
import { buildMatch } from '~/test/factories';

import { MatchPage } from './MatchPage';

vi.mock('~/helpers', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useAuth: vi.fn(),
    useMatch: vi.fn(),
  };
});

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

let currentLocation: Location | undefined;

function LocationProbe() {
  currentLocation = useLocation();

  return null;
}

interface RenderOptions {
  hash?: string;
  match?: Match;
  user?: User;
}

function renderMatchPage({ hash, match, user }: RenderOptions = {}) {
  const matchContext = buildMatchValue({ activeMatch: match });

  vi.mocked(useMatch).mockReturnValue(matchContext);
  vi.mocked(useAuth).mockReturnValue(buildAuthValue(user));

  const matchPath = `/match/${match?.id ?? 'match-1'}`;

  render(
    <MemoryRouter initialEntries={[hash ? `${matchPath}#${hash}` : matchPath]}>
      <LocationProbe />
      <Routes>
        <Route path="/match/:matchId" element={<MatchPage />} />
      </Routes>
    </MemoryRouter>,
  );

  return { matchContext, getLocation: () => currentLocation };
}

describe('MatchPage', () => {
  beforeEach(() => {
    currentLocation = undefined;
  });

  describe('when the route carries a match id', () => {
    it('connects to that match', () => {
      const { matchContext } = renderMatchPage();

      expect(matchContext.connectToMatch).toHaveBeenCalledWith('match-1');
    });
  });

  describe('when no match is connected', () => {
    it('shows the loading indicator in place of the match view', () => {
      renderMatchPage();

      expect(document.querySelector('svg[viewBox="0 0 100 100"]')).toBeInTheDocument();
    });
  });

  describe.each([
    [MatchStatus.AWAITING, 'Placar Geral'],
    [MatchStatus.CLOSED, 'Closed View'],
    [MatchStatus.PLAYERS_BIDDING, 'Registrando Apostas'],
    [MatchStatus.PLAYERS_JOINING, 'Placar Geral'],
    [MatchStatus.PLAYING, 'Playing View'],
    [MatchStatus.REPORTING_TRICKS, 'Registrando Acertos e Erros'],
  ])('when the match status is %s', (status, expectedContent) => {
    it('shows the view that belongs to that status', () => {
      renderMatchPage({ match: buildMatch({ status }) });

      expect(screen.getByText(expectedContent)).toBeInTheDocument();
    });
  });

  describe('when the signed user owns the match', () => {
    it('lets the owner change the match status', async () => {
      const user = userEvent.setup();
      const match = buildMatch({ createdBy: 'user-1', status: MatchStatus.AWAITING });
      const { matchContext } = renderMatchPage({
        match,
        user: { id: 'user-1', name: 'Ana', avatar: 'ana.svg' },
      });

      await user.click(screen.getByRole('combobox', { name: 'Status do jogo' }));
      await user.click(await screen.findByRole('option', { name: 'Em jogo' }));

      expect(matchContext.updateMatch).toHaveBeenCalledWith({ status: MatchStatus.PLAYING });
    });
  });

  describe('when the signed user does not own the match', () => {
    it('hides the status selector', () => {
      renderMatchPage({
        match: buildMatch({ createdBy: 'user-1' }),
        user: { id: 'user-2', name: 'Bia', avatar: 'bia.svg' },
      });

      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });
  });

  describe('when the share link key matches a match accepting players', () => {
    it('adds the signed user and removes the key from the URL', async () => {
      const match = buildMatch({
        key: 'ABC123',
        status: MatchStatus.PLAYERS_JOINING,
      });
      const { matchContext, getLocation } = renderMatchPage({
        hash: 'ABC123',
        match,
        user: { id: 'user-1', name: 'Ana', avatar: 'ana.svg' },
      });

      expect(matchContext.addCurrentUser).toHaveBeenCalledOnce();

      await waitFor(() => {
        expect(getLocation()?.hash).toBe('');
      });
    });
  });

  describe('when the share link key belongs to another match', () => {
    it('does not add the signed user', () => {
      const match = buildMatch({
        key: 'ABC123',
        status: MatchStatus.PLAYERS_JOINING,
      });
      const { matchContext } = renderMatchPage({ hash: 'OTHER1', match });

      expect(matchContext.addCurrentUser).not.toHaveBeenCalled();
    });
  });

  describe('when the match is no longer accepting players', () => {
    it('does not add the signed user', () => {
      const match = buildMatch({
        key: 'ABC123',
        status: MatchStatus.PLAYING,
      });
      const { matchContext } = renderMatchPage({ hash: 'ABC123', match });

      expect(matchContext.addCurrentUser).not.toHaveBeenCalled();
    });
  });
});
