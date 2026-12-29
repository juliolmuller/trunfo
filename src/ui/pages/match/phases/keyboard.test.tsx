import { ThemeProvider } from '@mui/material/styles';
import { act, fireEvent, render, type RenderResult, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cancelHand, placeBid, reportTricks, startHand, startPlaying } from '~/data/matches';
import { type Hand, MatchStatus } from '~/domain/types';
import { buildHand, buildMatch } from '~/test/factories';
import { FeedbackProvider } from '~/ui/components/Feedback';
import { KeyboardProvider } from '~/ui/keyboard/KeyboardProvider';
import { theme } from '~/ui/theme/theme';

import { type MatchView } from '../types';
import { PhasePanel } from './PhasePanel';

vi.mock('~/data/firebase', () => ({ auth: { onAuthStateChanged: vi.fn() }, db: {} }));
vi.mock('~/data/matches', async (original) => ({
  ...(await original<typeof import('~/data/matches')>()),
  cancelHand: vi.fn(() => Promise.resolve()),
  placeBid: vi.fn(() => Promise.resolve()),
  reportTricks: vi.fn(() => Promise.resolve()),
  startHand: vi.fn(() => Promise.resolve()),
  startPlaying: vi.fn(() => Promise.resolve()),
}));

const CTRL_ENTER = '{Control>}{Enter}{/Control}';

function screenOf(status: MatchStatus, hand: Hand | null): ReactElement {
  const match = buildMatch({ currentHandId: hand?.id ?? null, status });
  const view: MatchView = {
    canManage: true,
    currentHand: hand,
    hands: hand ? [hand] : [],
    isOwner: true,
    match,
    me: null,
    playerById: (playerId) => match.players.find((player) => player.id === playerId),
    rows: [],
    user: null,
  };

  return (
    <ThemeProvider theme={theme}>
      <FeedbackProvider>
        <KeyboardProvider>
          <PhasePanel view={view} />
          <input aria-label="Nome" />
        </KeyboardProvider>
      </FeedbackProvider>
    </ThemeProvider>
  );
}

const show = (status: MatchStatus, hand: Hand | null = null): RenderResult =>
  render(screenOf(status, hand));

const checked = (): null | string =>
  screen.queryByRole('radio', { checked: true })?.getAttribute('aria-label') ?? null;

const bidding = (bids: Array<null | number>, playerTurn: null | string): Hand =>
  buildHand({ bids, cardsPerHand: 12, playerTurn });

describe('running a hand from the keyboard', () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    user = userEvent.setup({ delay: null });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    localStorage.clear();
  });

  const pass = (ms: number): void => {
    vi.setSystemTime(Date.now() + ms);
  };

  describe('while bidding', () => {
    it('records the number typed for the player on turn, with nothing focused', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.keyboard('10');

      expect(checked()).toBe('10');
      expect(placeBid).not.toHaveBeenCalled();

      await user.keyboard('{Enter}');

      expect(placeBid).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'p1', 10);
    });

    it('explains why Enter does nothing without a number', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.keyboard('{Enter}');

      expect(screen.getByText('Digite um número primeiro.')).toBeInTheDocument();
      expect(placeBid).not.toHaveBeenCalled();
    });

    it('does not record the last selection after a number that is too high', async () => {
      const hand = buildHand({ cardsPerHand: 8, playerTurn: 'p1' });

      show(MatchStatus.BIDDING, hand);
      await user.keyboard('39{Enter}');

      expect(screen.getByText('O máximo é 8.')).toBeInTheDocument();
      expect(placeBid).not.toHaveBeenCalled();
    });

    it('leaves the keys to a text field', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.type(screen.getByRole('textbox', { name: 'Nome' }), '3{Enter}');

      expect(checked()).toBeNull();
    });

    it('leaves combinations to the browser', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.keyboard('{Control>}3{/Control}');

      expect(checked()).toBeNull();
    });

    it('gives the keys only to an open dialog', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.click(screen.getByRole('button', { name: 'Registrar palpite: Player 3' }));
      await user.keyboard('4{Enter}');

      expect(placeBid).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'p3', 4);
    });

    it('keeps a number typed while saving for the next player', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}2');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([3], 'p2')));

      expect(checked()).toBe('2');

      await user.keyboard('{Enter}');

      expect(placeBid).toHaveBeenLastCalledWith('match-1', 'hand-0', 'p2', 2);
    });

    it('drops the number when the player bids by themselves meanwhile', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('1');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([5], 'p2')));
      await user.keyboard('0{Enter}');

      expect(screen.getByText('Player 1 já registrou. Agora é Player 2.')).toBeInTheDocument();
      expect(checked()).toBeNull();
      expect(placeBid).not.toHaveBeenCalled();

      pass(1000);
      await user.keyboard('2');

      expect(checked()).toBe('2');
    });

    it.each([
      ['Ctrl', CTRL_ENTER],
      ['Cmd', '{Meta>}{Enter}{/Meta}'],
    ])('moves on with %s + Enter only a moment after the last bid', async (_, keys) => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      await user.keyboard(keys);

      expect(startPlaying).not.toHaveBeenCalled();

      pass(1000);
      await user.keyboard(keys);

      expect(startPlaying).toHaveBeenCalledOnce();
    });

    it('tells assistive technology both combinations that move on', () => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));

      expect(screen.getByRole('button', { name: /^Começar/ })).toHaveAttribute(
        'aria-keyshortcuts',
        'Control+Enter Meta+Enter',
      );
    });

    it.each([
      ['Enter alone', '{Enter}'],
      ['Ctrl + Shift + Enter', '{Control>}{Shift>}{Enter}{/Shift}{/Control}'],
      ['Ctrl + Alt + Enter', '{Control>}{Alt>}{Enter}{/Alt}{/Control}'],
    ])('does not move on with %s', async (_, keys) => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      pass(1000);
      await user.keyboard(keys);

      expect(startPlaying).not.toHaveBeenCalled();
    });

    it('moves on with the focus on another button, without pressing it', async () => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      pass(1000);
      act(() => screen.getByRole('button', { name: 'Registrar palpite: Player 1' }).focus());
      await user.keyboard(CTRL_ENTER);

      expect(startPlaying).toHaveBeenCalledOnce();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('leaves Ctrl + Enter to a text field', async () => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      pass(1000);
      await user.type(screen.getByRole('textbox', { name: 'Nome' }), CTRL_ENTER);

      expect(startPlaying).not.toHaveBeenCalled();
    });

    it('does not record a bid with Ctrl + Enter', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.keyboard(`3${CTRL_ENTER}`);

      expect(checked()).toBe('3');
      expect(placeBid).not.toHaveBeenCalled();
    });

    it('waits the same moment before Enter presses the button in focus', async () => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      act(() => screen.getByRole('button', { name: 'Começar as rodadas' }).focus());
      await user.keyboard('{Enter}');

      expect(startPlaying).not.toHaveBeenCalled();

      pass(1000);
      await user.keyboard('{Enter}');

      expect(startPlaying).toHaveBeenCalledOnce();
    });

    it('moves on only once with Ctrl + Enter and the focus on the button', async () => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      pass(1000);

      const button = screen.getByRole('button', { name: 'Começar as rodadas' });

      act(() => button.focus());

      // `fireEvent` returns false when the default action, a click, was prevented.
      expect(fireEvent.keyDown(button, { ctrlKey: true, key: 'Enter' })).toBe(false);
      expect(startPlaying).toHaveBeenCalledOnce();
    });

    it('does not carry a number over to the hand dealt in place of a canceled one', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}2');
      view.rerender(screenOf(MatchStatus.BIDDING, { ...bidding([3], 'p2'), id: 'another-hand' }));

      expect(checked()).toBeNull();
    });

    it('moves on at once with a click', async () => {
      show(MatchStatus.BIDDING, bidding([1, 1, 1], null));
      await user.click(screen.getByRole('button', { name: 'Começar as rodadas' }));

      expect(startPlaying).toHaveBeenCalledOnce();
    });

    it('keeps the number typed for a later player when an old save fails', async () => {
      let failFirst = (): void => undefined;

      vi.mocked(placeBid).mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            failFirst = () => reject(new Error('offline'));
          }),
      );

      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([5], 'p2')));
      pass(1000);
      await user.keyboard('4{Enter}2');
      await act(async () => failFirst());
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([5, 4], 'p3')));

      expect(checked()).toBe('2');
    });
  });

  describe('while scoring', () => {
    it('records the number typed for the next player', async () => {
      show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon: [1] }));
      await user.keyboard('2{Enter}');

      expect(reportTricks).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'p2', 2);
    });

    it('drops what was typed when the player reports another number during the save', async () => {
      const scoring = (tricksWon: number[]): ReactElement =>
        screenOf(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon }));
      const view = render(scoring([]));

      await user.keyboard('1{Enter}2');
      view.rerender(scoring([0]));
      await user.keyboard('{Enter}');

      expect(screen.getByText('Player 1 já registrou. Agora é Player 2.')).toBeInTheDocument();
      expect(checked()).toBeNull();
      expect(reportTricks).toHaveBeenCalledOnce();
    });
  });

  describe('choosing whose result comes next', () => {
    const asked = (): string => screen.getByRole('radiogroup').getAttribute('aria-label') ?? '';

    beforeEach(() => {
      Element.prototype.scrollIntoView = vi.fn();
    });

    it('goes to the next and the previous player without a result', async () => {
      show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon: [null, 1] }));
      await user.keyboard('{PageDown}');

      expect(asked()).toBe('Quantas rodadas Player 3 fez?');

      await user.keyboard('{PageUp}');

      expect(asked()).toBe('Quantas rodadas Player 1 fez?');
    });

    it('takes the focus along only when it was on the entry left behind', async () => {
      show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] }));
      await user.keyboard('2{PageDown}');

      expect(asked()).toBe('Quantas rodadas Player 2 fez?');
      expect(screen.getByRole('radio', { name: '0' })).toHaveFocus();

      const row = screen.getByRole('button', { name: 'Registrar resultado: Player 1' });

      act(() => row.focus());
      await user.keyboard('{PageDown}');

      expect(row).toHaveFocus();
    });

    it('drops the number typed for the player left behind', async () => {
      show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] }));
      await user.keyboard('2{PageDown}');

      expect(checked()).toBeNull();
      expect(reportTricks).not.toHaveBeenCalled();
    });

    it('waits for a result being saved', async () => {
      vi.mocked(reportTricks).mockReturnValueOnce(new Promise(() => undefined));
      show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] }));
      await user.keyboard('2{Enter}{PageDown}');

      expect(asked()).toBe('Quantas rodadas Player 1 fez?');
    });

    it('goes back to the table order once the chosen result is recorded', async () => {
      const view = show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] }));

      await user.keyboard('{PageUp}2{Enter}');

      expect(reportTricks).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'p3', 2);

      vi.mocked(Element.prototype.scrollIntoView).mockClear();
      view.rerender(
        screenOf(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon: [null, null, 2] })),
      );

      expect(asked()).toBe('Quantas rodadas Player 1 fez?');
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([
        screen.getByRole('radiogroup').closest('li'),
      ]);
    });

    it('keeps the entry where it is when the chosen result is cleared later', async () => {
      const view = show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] }));

      await user.keyboard('{PageUp}');
      view.rerender(
        screenOf(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon: [null, null, 2] })),
      );
      pass(1000);
      await user.keyboard('2');
      view.rerender(screenOf(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] })));

      expect(asked()).toBe('Quantas rodadas Player 1 fez?');
      expect(checked()).toBe('2');
    });

    it('waits for a correction still being saved after its dialog closes', async () => {
      vi.mocked(reportTricks).mockReturnValueOnce(new Promise(() => undefined));
      show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon: [2] }));
      await user.click(screen.getByRole('button', { name: 'Registrar resultado: Player 1' }));
      await user.keyboard('1{Enter}{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      const before = asked();

      await user.keyboard('{PageDown}');

      expect(reportTricks).toHaveBeenCalledExactlyOnceWith('match-1', 'hand-0', 'p1', 1);
      expect(asked()).toBe(before);
    });
  });

  describe('correcting the last value with Backspace', () => {
    it('opens the last bid the owner recorded and saves the new number', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([3], 'p2')));
      await user.keyboard('{Backspace}');

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 1' })).toBeInTheDocument();

      await user.keyboard('5{Enter}');

      expect(placeBid).toHaveBeenLastCalledWith('match-1', 'hand-0', 'p1', 5);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('erases the number being typed before reaching the last bid', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([3], 'p2')));
      await user.keyboard('4{Backspace}');

      expect(checked()).toBeNull();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('still works once every bid is placed', async () => {
      const view = show(MatchStatus.BIDDING, bidding([1, 1], 'p3'));

      await user.keyboard('2{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([1, 1, 2], null)));
      await user.keyboard('{Backspace}');

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 3' })).toBeInTheDocument();
    });

    it('opens the last result while scoring', async () => {
      const view = show(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1] }));

      await user.keyboard('2{Enter}');
      view.rerender(screenOf(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon: [2] })));
      await user.keyboard('{Backspace}');

      expect(
        screen.getByRole('dialog', { name: 'Rodadas feitas por Player 1' }),
      ).toBeInTheDocument();
    });

    it('keeps the order when a correction fails', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([3], 'p2')));
      await user.keyboard('4{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([3, 4], 'p3')));
      vi.mocked(placeBid).mockRejectedValueOnce(new Error('offline'));
      await user.click(screen.getByRole('button', { name: 'Registrar palpite: Player 1' }));
      await user.keyboard('5{Enter}');
      await user.click(screen.getByRole('button', { name: 'Cancelar' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await user.keyboard('{Backspace}');

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 2' })).toBeInTheDocument();
    });

    it('skips a result the player replaced with their own', async () => {
      const scoring = (tricksWon: Array<null | number>): ReactElement =>
        screenOf(MatchStatus.SCORING, buildHand({ bids: [1, 1, 1], tricksWon }));
      const view = render(scoring([]));

      await user.keyboard('2{Enter}');
      view.rerender(scoring([2]));
      view.rerender(scoring([null]));
      view.rerender(scoring([1]));
      pass(1000);
      await user.keyboard('{Backspace}');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('clears a number that is too high before reaching the last bid', async () => {
      const upTo8 = (bids: number[], playerTurn: string): ReactElement =>
        screenOf(MatchStatus.BIDDING, buildHand({ bids, cardsPerHand: 8, playerTurn }));
      const view = render(upTo8([], 'p1'));

      await user.keyboard('3{Enter}');
      view.rerender(upTo8([3], 'p2'));
      await user.keyboard('9{Backspace}');

      expect(screen.queryByText('O máximo é 8.')).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await user.keyboard('{Backspace}');

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 1' })).toBeInTheDocument();
    });

    it('holds another save while the last correction is on its way', async () => {
      const view = show(MatchStatus.BIDDING, bidding([], 'p1'));

      await user.keyboard('3{Enter}');
      view.rerender(screenOf(MatchStatus.BIDDING, bidding([3], 'p2')));
      vi.mocked(placeBid).mockReturnValueOnce(new Promise(() => undefined));
      await user.keyboard('{Backspace}5{Enter}{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await user.keyboard('{Backspace}6{Enter}');

      expect(screen.getByRole('dialog', { name: 'Palpite de Player 1' })).toBeInTheDocument();
      expect(placeBid).toHaveBeenCalledTimes(2);

      // Nor does the turn change under it.
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await user.click(screen.getByRole('button', { name: 'Mais opções: Player 3' }));

      expect(screen.getByRole('menuitem', { name: 'Dar a vez' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    it('does nothing when the owner recorded no bid', async () => {
      show(MatchStatus.BIDDING, bidding([3], 'p2'));
      await user.keyboard('{Backspace}');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('canceling the hand with X', () => {
    it('asks first, with the focus on the way out', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.keyboard('x');

      expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();

      await user.keyboard('{Enter}');

      expect(cancelHand).not.toHaveBeenCalled();
    });
  });

  describe('between hands', () => {
    it('deals the number of cards typed', async () => {
      show(MatchStatus.AWAITING);
      pass(1000);
      await user.keyboard(CTRL_ENTER);

      expect(screen.getByRole('dialog')).toBeInTheDocument();

      await user.keyboard(`12${CTRL_ENTER}`);

      expect(startHand).toHaveBeenCalledExactlyOnceWith(
        'match-1',
        expect.objectContaining({ cardsPerHand: 12, leadPlayer: 'p1' }),
      );
    });

    it('does not deal zero cards', async () => {
      show(MatchStatus.AWAITING);
      pass(1000);
      await user.keyboard(`${CTRL_ENTER}0${CTRL_ENTER}`);

      expect(screen.getByText('O mínimo é 1.')).toBeInTheDocument();
      expect(startHand).not.toHaveBeenCalled();
    });

    it('does not deal with Enter alone', async () => {
      show(MatchStatus.AWAITING);
      pass(1000);
      await user.keyboard(`${CTRL_ENTER}12{Enter}`);

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(startHand).not.toHaveBeenCalled();
    });

    it('does not deal with a second tap of Ctrl + Enter', async () => {
      show(MatchStatus.AWAITING);
      pass(1000);
      await user.keyboard(`${CTRL_ENTER}${CTRL_ENTER}`);

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(startHand).not.toHaveBeenCalled();
    });
  });

  describe('when the shortcuts are turned off in another tab', () => {
    it('stops hearing the page', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      localStorage.setItem('trunfo.keyboard.shortcuts', 'false');
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: 'trunfo.keyboard.shortcuts' }));
      });
      await user.keyboard('3');

      expect(checked()).toBeNull();
    });
  });

  describe('when the shortcuts are off', () => {
    beforeEach(() => {
      localStorage.setItem('trunfo.keyboard.shortcuts', 'false');
    });

    it('works only with the focus on the cards', async () => {
      show(MatchStatus.BIDDING, bidding([], 'p1'));
      await user.keyboard('3');

      expect(checked()).toBeNull();

      act(() => screen.getByRole('radio', { name: '0' }).focus());
      await user.keyboard('3');

      expect(checked()).toBe('3');
    });
  });
});
