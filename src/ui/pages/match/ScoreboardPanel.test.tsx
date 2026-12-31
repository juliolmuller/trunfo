import { ThemeProvider } from '@mui/material/styles';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { scoreboard } from '~/domain/scoreboard';
import { type Hand, type Match } from '~/domain/types';
import { buildHand, buildMatch, buildPlayer } from '~/test/factories';
import { renderWithTheme } from '~/test/render';
import { ROW_HEIGHT, stubRowMotion } from '~/test/rowMotion';
import { theme } from '~/ui/theme/theme';

import { RankingMotionProvider } from './RankingMotion';
import { ScoreboardPanel } from './ScoreboardPanel';
import { type MatchView } from './types';

function viewOf(match: Match, hands: Hand[]): MatchView {
  return {
    match,
    hands,
    currentHand: null,
    user: null,
    me: null,
    isOwner: false,
    canManage: false,
    rows: scoreboard(match.players, hands, match.settings),
    playerById: (id) => match.players.find((player) => player.id === id),
  };
}

describe('ScoreboardPanel', () => {
  it('explains the tiebreakers, in the order they apply', () => {
    const match = buildMatch({ playerCount: 2 });
    const hands = [
      buildHand({
        players: ['p1', 'p2'],
        bids: [1, 1],
        tricksWon: [1, 1],
        closedAt: new Date(0),
      }),
    ];

    renderWithTheme(<ScoreboardPanel view={viewOf(match, hands)} />);

    const note = screen.getByRole('region', { name: 'Critérios de desempate' });

    expect(
      within(note)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'mais partidas jogadas',
      'mais partidas sem perder pontos',
      'maior soma de palpites',
      'mais rodadas feitas',
    ]);
  });

  describe('when the ranking changes', () => {
    const match = buildMatch({ playerCount: 3 });
    // Player 3 goes from the last place to the first.
    const thirdWins = buildHand({
      bids: [0, 0, 3],
      tricksWon: [0, 0, 3],
      closedAt: new Date(0),
    });
    // Player 2 passes the other two.
    const secondWins = buildHand({
      index: 1,
      cardsPerHand: 5,
      bids: [0, 5, 0],
      tricksWon: [0, 5, 0],
      closedAt: new Date(1),
    });
    let motion: ReturnType<typeof stubRowMotion>;

    const board = (hands: Hand[], of: Match = match): ReactElement => (
      <ThemeProvider theme={theme}>
        <ScoreboardPanel view={viewOf(of, hands)} />
      </ThemeProvider>
    );

    beforeEach(() => {
      localStorage.clear();
      motion = stubRowMotion();
    });

    it('moves each player from the place they had', () => {
      const page = render(board([]));

      page.rerender(board([thirdWins]));

      expect(motion.moves()).toEqual({
        'Player 1': -ROW_HEIGHT,
        'Player 2': -ROW_HEIGHT,
        'Player 3': 2 * ROW_HEIGHT,
      });
    });

    it('starts from where a player is when it changes again halfway', () => {
      const page = render(board([]));

      page.rerender(board([thirdWins]));
      motion.clear();
      motion.holdAt('Player 3', 20);
      page.rerender(board([thirdWins, secondWins]));

      expect(motion.moves()).toEqual({
        'Player 1': -ROW_HEIGHT,
        'Player 2': 2 * ROW_HEIGHT,
        'Player 3': -ROW_HEIGHT + 20,
      });
    });

    it('leaves in place the players who keep theirs', () => {
      const page = render(board([thirdWins]));

      page.rerender(
        board([
          thirdWins,
          buildHand({
            index: 1,
            bids: [0, 1, 0],
            tricksWon: [0, 1, 0],
            closedAt: new Date(1),
          }),
        ]),
      );

      expect(motion.moves()).toEqual({ 'Player 1': -ROW_HEIGHT, 'Player 2': ROW_HEIGHT });
    });

    it('changes at once with reduced motion', () => {
      const { matchMedia } = window;

      vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
        Object.defineProperty(matchMedia(query), 'matches', {
          value: query === '(prefers-reduced-motion: reduce)',
        }),
      );

      const page = render(board([]));

      page.rerender(board([thirdWins]));

      expect(motion.moves()).toEqual({});
    });

    it('moves nobody when only who is listed changes', async () => {
      const withInactive = buildMatch({
        players: [
          buildPlayer({ seat: 1, active: false }),
          buildPlayer({ seat: 2 }),
          buildPlayer({ seat: 3 }),
        ],
      });

      render(board([thirdWins], withInactive));
      await userEvent.click(screen.getByRole('switch', { name: /inativos/i }));

      expect(screen.getByText('Player 1')).toBeInTheDocument();
      expect(motion.moves()).toEqual({});
    });

    it('starts from where each player was among rows of different heights', async () => {
      const withInactive = buildMatch({
        players: [
          buildPlayer({ seat: 1, active: false }),
          buildPlayer({ seat: 2 }),
          buildPlayer({ seat: 3 }),
        ],
      });
      // Player 1 was still there then, and has a place because of it.
      const firstWins = buildHand({
        bids: [3, 0, 0],
        tricksWon: [3, 0, 0],
        closedAt: new Date(0),
      });
      const thirdPasses = buildHand({
        index: 1,
        cardsPerHand: 5,
        bids: [null, 0, 5],
        tricksWon: [null, 0, 5],
        closedAt: new Date(1),
      });
      const tall = ROW_HEIGHT + 8;

      motion.setHeight('Player 1', tall);

      const page = render(board([firstWins], withInactive));

      await userEvent.click(screen.getByRole('switch', { name: /inativos/i }));
      page.rerender(board([firstWins, thirdPasses], withInactive));

      expect(motion.moves()).toEqual({
        'Player 1': -ROW_HEIGHT,
        'Player 2': -ROW_HEIGHT,
        'Player 3': tall + ROW_HEIGHT,
      });
    });

    it('moves from the last ranking seen when the scoreboard opens after the change', () => {
      const page = (hands: Hand[], shown: boolean): ReactElement => (
        <MemoryRouter initialEntries={[{ key: 'opens-after', pathname: '/' }]}>
          <RankingMotionProvider ranking={viewOf(match, hands).rows.map((row) => row.player.id)}>
            {shown && board(hands)}
          </RankingMotionProvider>
        </MemoryRouter>
      );
      const visit = render(page([], false));

      visit.rerender(page([thirdWins], true));

      expect(motion.moves()).toEqual({
        'Player 1': -ROW_HEIGHT,
        'Player 2': -ROW_HEIGHT,
        'Player 3': 2 * ROW_HEIGHT,
      });
    });
  });
});
