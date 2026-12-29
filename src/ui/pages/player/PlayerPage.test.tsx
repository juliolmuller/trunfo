import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type MatchState } from '~/data/hooks';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { type SubpageState } from '../match/subpageState';
import { PlayerPage } from './PlayerPage';

const state = vi.hoisted(() => ({
  blocked: false,
  takingOver: false,
  match: {} as MatchState,
  takeOver: vi.fn(),
}));

vi.mock('~/data/hooks', () => ({
  useAuth: () => ({ user: null }),
  useConnected: () => null,
  useSingleInstance: () => ({
    blocked: state.blocked,
    takeOver: state.takeOver,
    takingOver: state.takingOver,
  }),
  useMatch: () => state.match,
}));

const CLOSED = new Date('2026-12-15T21:00:00Z');
const PLAYERS = [
  buildPlayer({ name: 'Ana', seat: 1 }),
  buildPlayer({ name: 'Bia', seat: 2 }),
  buildPlayer({ lateJoiner: true, name: 'Caio', seat: 3, startingScore: 20 }),
  buildPlayer({ lateJoiner: true, name: 'Duda', seat: 4, startingScore: 15 }),
];
const HANDS = [
  buildHand({ bids: [2, 1], closedAt: CLOSED, players: ['p1', 'p2'], tricksWon: [2, 1] }),
  buildHand({
    bids: [0, 1, 1],
    closedAt: CLOSED,
    index: 1,
    players: ['p1', 'p2', 'p3'],
    tricksWon: [0, 3, 0],
  }),
];

function renderPlayer(playerId: string, state?: SubpageState): void {
  renderWithTheme(
    <MemoryRouter initialEntries={[{ pathname: `/matches/match-1/players/${playerId}`, state }]}>
      <Routes>
        <Route path="/matches/:matchId" element={<p>A mesa</p>} />
        <Route path="/matches/:matchId/hands/:handId" element={<p>A partida</p>} />
        <Route path="/matches/:matchId/players/:playerId" element={<PlayerPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const cellsOf = (row: HTMLElement): Array<null | string> =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

beforeEach(() => {
  state.match = {
    error: null,
    hands: HANDS,
    match: buildMatch({ players: PLAYERS }),
    stale: false,
  };
});

describe('PlayerPage', () => {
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
      renderPlayer('p1');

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
      renderPlayer('p1');

      expect(screen.getByRole('button', { name: /Usar aqui/ })).toBeDisabled();
      expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    });
  });

  it("shows only that player's bid, result, points and total in each hand, newest first", () => {
    renderPlayer('p1');

    const [, second, first] = screen.getAllByRole('row');

    expect(screen.getByRole('heading', { level: 1, name: 'Ana' })).toBeInTheDocument();
    expect(screen.getByText('1º lugar · +20 pontos')).toBeInTheDocument();
    expect(cellsOf(first!)).toEqual(['2', 'Acertou! 2', '+20', '+20']);
    expect(cellsOf(second!)).toEqual(['0', 'Acertou! 0', '0', '+20']);
    expect(screen.queryByText('Bia')).not.toBeInTheDocument();
  });

  it('counts a hit zero bid in the hit rate, and says that it scores nothing', () => {
    renderPlayer('p1');

    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('Palpitou 0 e fez 0').closest('li')).toHaveTextContent('1 partida');
    expect(screen.getByText('Conta como acerto, mas não pontua neste jogo.')).toBeInTheDocument();
  });

  it('shows the hands before a late joiner came and the score they started with', () => {
    renderPlayer('p3');

    const [, second, first, start] = screen.getAllByRole('row');

    expect(cellsOf(second!)).toEqual(['1', 'Errou por 1 0', '−10', '+10']);
    expect(first).toHaveTextContent('Não jogou');
    expect(start).toHaveTextContent('Pontuação inicial+20');
  });

  it('shows the starting score of a late joiner who started at zero', () => {
    const players = PLAYERS.map((player) =>
      player.id === 'p3' ? { ...player, startingScore: 0 } : player,
    );

    state.match = { ...state.match, match: buildMatch({ players }) };
    renderPlayer('p3');

    expect(screen.getAllByRole('row').at(-1)).toHaveTextContent('Pontuação inicial0');
  });

  it('leads back to the match when opened by its link', async () => {
    renderPlayer('p1');
    await userEvent.click(screen.getByRole('link', { name: 'Voltar ao jogo' }));

    expect(screen.getByText('A mesa')).toBeInTheDocument();
  });

  describe('when opened from a hand', () => {
    it('leads back to that hand', () => {
      renderPlayer('p1', { from: 'hand', handId: 'hand-1', number: 2 });

      expect(screen.getByRole('link', { name: 'Voltar à partida 2' })).toHaveAttribute(
        'href',
        '/matches/match-1/hands/hand-1',
      );
    });
  });

  describe('when the player has no closed hand', () => {
    it('says that there are no statistics yet, and lists the hands they missed', () => {
      renderPlayer('p4');

      const [, second, first, start] = screen.getAllByRole('row');

      expect(screen.getByText('Nenhuma partida jogada ainda')).toBeInTheDocument();
      expect(screen.queryByText('Taxa de acertos')).not.toBeInTheDocument();
      expect(second).toHaveTextContent('Não jogou');
      expect(first).toHaveTextContent('Não jogou');
      expect(start).toHaveTextContent('Pontuação inicial+15');
    });

    it('shows no table before the first closed hand of the match', () => {
      state.match = { ...state.match, hands: [buildHand()] };
      renderPlayer('p4');

      expect(screen.getByText('Nenhuma partida jogada ainda')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  describe('when the player is not in the match', () => {
    it('says that the player was not found', () => {
      renderPlayer('p9');

      expect(screen.getByRole('heading', { name: 'Jogador não encontrado' })).toBeInTheDocument();
    });
  });
});
