import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type MatchState } from '~/data/hooks';
import { MatchStatus, type User } from '~/domain/types';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { HandPage } from './HandPage';

const state = vi.hoisted(() => ({ match: {} as MatchState, user: null as null | User }));

vi.mock('~/data/hooks', () => ({
  useAuth: () => ({ user: state.user }),
  useConnected: () => null,
  useSingleInstance: () => ({ blocked: false, takeOver: vi.fn(), takingOver: false }),
  useMatch: () => state.match,
}));
vi.mock('~/data/matches', () => ({ correctEntries: vi.fn(), entryEdits: vi.fn() }));

const OWNER: User = { accountPhotoURL: null, id: 'owner-uid', name: 'Ana', photoURL: null };
const DEALT = new Date('2026-12-15T21:00:00Z');
const CLOSED = new Date('2026-12-15T22:05:00Z');
const PLAYERS = [
  buildPlayer({ name: 'Ana', seat: 1 }),
  buildPlayer({ name: 'Bia', seat: 2 }),
  buildPlayer({ name: 'Caio', seat: 3 }),
];
const HANDS = [
  // Ana +10, Bia 0, Caio −10.
  buildHand({ bids: [1, 0, 1], cardsPerHand: 1, closedAt: CLOSED, tricksWon: [1, 0, 0] }),
  // Ana −20, Bia 0, Caio +20.
  buildHand({
    bids: [2, 0, 2],
    cardsPerHand: 2,
    closedAt: CLOSED,
    createdAt: DEALT,
    index: 1,
    leadPlayer: 'p2',
    tricksWon: [0, 0, 2],
    trumpColor: 'blue',
  }),
  buildHand({ index: 2 }),
];

function renderHand(handId: string): void {
  const router = createMemoryRouter(
    [
      { element: <p>Outra página</p>, path: '/matches/:matchId/players/:playerId' },
      { element: <HandPage />, path: '/matches/:matchId/hands/:handId' },
      { element: <p>A mesa</p>, path: '/matches/:matchId' },
    ],
    {
      initialEntries: [
        '/matches/match-1',
        { pathname: `/matches/match-1/hands/${handId}`, state: { from: 'match' } },
      ],
    },
  );

  renderWithTheme(<RouterProvider router={router} />);
}

/**
 * The text of each row of a table, without its headings.
 */
const rowsOf = (name: RegExp): Array<null | string> =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent);

beforeEach(() => {
  state.user = null;
  state.match = {
    error: null,
    hands: HANDS,
    match: buildMatch({ players: PLAYERS, status: MatchStatus.AWAITING }),
    stale: false,
  };
});

describe('HandPage', () => {
  it('says which hand it is, with its cards and trump color', () => {
    renderHand('hand-1');

    expect(screen.getByRole('heading', { level: 1, name: 'Partida 2' })).toBeInTheDocument();
    expect(screen.getByText('2 cartas')).toBeInTheDocument();
    expect(screen.getByText('Cor-trunfo: Azul')).toBeInTheDocument();
  });

  it("shows each player's bid, result and points, in the order of the table", () => {
    renderHand('hand-1');

    const rows = rowsOf(/^Palpite, rodadas feitas e pontos/);

    expect(rows[0]).toMatch(/Ana2Errou por 2 0−20$/);
    expect(rows[1]).toMatch(/Bia1º a palpitar0Acertou! 00$/);
    expect(rows[2]).toMatch(/Caio2Acertou! 2\+20$/);
  });

  it('shows the scoreboard the hand left, with the places won and lost', () => {
    renderHand('hand-1');

    const rows = rowsOf(/^Placar depois da partida 2/);

    expect(rows[0]).toMatch(/^1º.*Caio2Subiu 2 lugares\+10$/);
    expect(rows[1]).toMatch(/^2º.*Bia–Ficou no mesmo lugar0$/);
    expect(rows[2]).toMatch(/^3º.*Ana2Caiu 2 lugares−10$/);
  });

  it('shows no change of places in the first hand', () => {
    renderHand('hand-0');

    expect(screen.queryByRole('columnheader', { name: 'Mudou' })).not.toBeInTheDocument();
  });

  it('marks everyone as new when the whole table changed after the first hand', () => {
    state.match = {
      ...state.match,
      hands: [
        HANDS[0]!,
        buildHand({
          bids: [1, 0],
          cardsPerHand: 2,
          closedAt: CLOSED,
          index: 1,
          leadPlayer: 'p4',
          players: ['p4', 'p5'],
          tricksWon: [1, 1],
        }),
      ],
      match: buildMatch({
        players: [
          ...PLAYERS.map((player) => ({ ...player, active: false })),
          buildPlayer({ name: 'Duda', seat: 4 }),
          buildPlayer({ name: 'Edu', seat: 5 }),
        ],
        status: MatchStatus.AWAITING,
      }),
    };
    renderHand('hand-1');

    expect(screen.getByRole('columnheader', { name: 'Mudou' })).toBeInTheDocument();
    expect(screen.getAllByText('Estreou')).toHaveLength(2);
  });

  it('still marks who bid first after they leave the match', () => {
    state.match = {
      ...state.match,
      match: buildMatch({
        players: PLAYERS.map((player) => ({ ...player, active: player.id !== 'p2' })),
        status: MatchStatus.AWAITING,
      }),
    };
    renderHand('hand-1');

    expect(rowsOf(/^Palpite, rodadas feitas e pontos/)[1]).toMatch(/BiaSaiu do jogo1º a palpitar/);
  });

  it('compares the hits of the table with the whole match', () => {
    renderHand('hand-1');

    expect(screen.getByText('67%')).toBeInTheDocument();
    expect(screen.getByText('Erraram o palpite').closest('li')).toHaveTextContent('1 jogador');
    expect(screen.getByText('No jogo todo, a taxa de acertos é de 67%.')).toBeInTheDocument();
  });

  it('compares the sum of the bids with the tricks there were', () => {
    renderHand('hand-1');

    expect(
      screen.getByText('A mesa palpitou 2 rodadas a mais do que a partida tinha.'),
    ).toBeInTheDocument();
  });

  it('names who scored the most and the least, and says how long it took', () => {
    renderHand('hand-1');

    expect(screen.getByText('Maior pontuação').parentElement).toHaveTextContent('+20Caio');
    expect(screen.getByText('Menor pontuação').parentElement).toHaveTextContent('−20Ana');
    expect(screen.getByText('1 h 5 min')).toBeInTheDocument();
  });

  it('goes to the hands around it, and back to the match from any of them', async () => {
    renderHand('hand-1');

    expect(screen.getByRole('button', { name: 'Próxima partida' })).toBeDisabled();
    await userEvent.click(screen.getByRole('link', { name: 'Partida anterior' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Partida 1' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Voltar ao jogo' }));
    expect(screen.getByText('A mesa')).toBeInTheDocument();
  });

  it('shows the correction only to the owner', () => {
    renderHand('hand-1');

    expect(screen.queryByRole('button', { name: 'Corrigir' })).not.toBeInTheDocument();
  });

  describe('when the owner sees it', () => {
    beforeEach(() => {
      state.user = OWNER;
    });

    it('counts a held Enter as one press, in the correction and on the button that opens it', async () => {
      renderHand('hand-1');

      const button = screen.getByRole('button', { name: 'Corrigir' });

      fireEvent.click(button);

      const field = (await screen.findAllByLabelText('Palpite'))[0]!;

      // `fireEvent` returns false when the browser is kept from acting on the key.
      for (const element of [field, button]) {
        expect(fireEvent.keyDown(element, { key: 'Enter', repeat: true })).toBe(false);
      }
    });

    it('offers no correction once the match is closed', () => {
      state.match = {
        ...state.match,
        match: buildMatch({ players: PLAYERS, status: MatchStatus.CLOSED }),
      };
      renderHand('hand-1');

      expect(screen.queryByRole('button', { name: 'Corrigir' })).not.toBeInTheDocument();
    });
  });

  it('says that a hand in progress has nothing to show yet', () => {
    renderHand('hand-2');

    expect(screen.getByText('Partida em andamento')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says when the hand is not in the match', () => {
    renderHand('hand-9');

    expect(screen.getByRole('heading', { name: 'Partida não encontrada' })).toBeInTheDocument();
  });
});
