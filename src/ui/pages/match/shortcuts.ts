import { bidsProblem } from '~/domain/bidding';
import { canPlaceOwnBid, canReportOwnTricks } from '~/domain/permissions';
import { activePlayers, hasRoomForPlayer } from '~/domain/players';
import { nextToReport, scoringProblem, stepToReport } from '~/domain/reporting';
import { MIN_PLAYERS } from '~/domain/settings';
import { MatchStatus } from '~/domain/types';

import { type MessageKey } from '../../i18n/t';
import { CTRL_ENTER } from '../../keyboard/KeyCap';
import { type MatchView } from './types';

export interface Shortcut {
  does: MessageKey;
  keys: string[];
}

/**
 * Whether the match page answers to the keyboard for this person: they run the
 * match or are at the table. Whoever only watches has nothing to enter
 * (docs/decisions.md, D52).
 */
export function hasShortcuts({ isOwner, me }: Pick<MatchView, 'isOwner' | 'me'>): boolean {
  return isOwner || me?.active === true;
}

type Entry = { confirms: MessageKey; number: MessageKey } | null;

/**
 * The number this person can enter now, if any.
 */
function entryOf(view: MatchView): Entry {
  const { currentHand: hand, match } = view;

  if (match.status === MatchStatus.BIDDING && hand) {
    const enters = view.canManage
      ? hand.playerTurn !== null
      : canPlaceOwnBid(match, hand, view.user?.id);

    return enters ? { confirms: 'bidding.submit', number: 'keyboard.does.bid' } : null;
  }

  if (match.status === MatchStatus.SCORING && hand) {
    const enters = view.canManage
      ? nextToReport(hand) !== null
      : canReportOwnTricks(match, hand, view.user?.id);

    return enters ? { confirms: 'scoring.submit', number: 'keyboard.does.tricks' } : null;
  }

  return null;
}

/**
 * What Ctrl + Enter moves the match on to, for the owner, while the button of
 * the phase is enabled.
 */
function phaseActionOf(view: MatchView, reordering: boolean): MessageKey | null {
  const { currentHand: hand, match } = view;

  if (!view.canManage) {
    return null;
  }

  const enoughPlayers = activePlayers(match.players).length >= MIN_PLAYERS;

  switch (match.status) {
    case MatchStatus.AWAITING:
      return enoughPlayers && !reordering ? 'awaiting.deal' : null;
    case MatchStatus.BIDDING:
      return hand && !bidsProblem(hand, match.settings) ? 'bidding.start' : null;
    case MatchStatus.PLAYERS_JOINING:
      return enoughPlayers ? 'players.start' : null;
    case MatchStatus.PLAYING:
      return hand ? 'playing.collect' : null;
    case MatchStatus.SCORING:
      return hand && !scoringProblem(hand) ? 'scoring.close' : null;
    default:
      return null;
  }
}

/**
 * Backspace erases what is being entered. For the owner it also reaches the
 * last bid or result they recorded.
 */
function backspaceOf(view: MatchView, entry: Entry): Shortcut[] {
  const { status } = view.match;
  const corrects =
    view.canManage && (status === MatchStatus.BIDDING || status === MatchStatus.SCORING);
  const keys = ['Backspace'];

  if (entry) {
    return [
      {
        does: corrects ? 'keyboard.does.eraseOrCorrect' : 'keyboard.does.erase',
        keys,
      },
    ];
  }

  return corrects ? [{ does: 'keyboard.does.correct', keys }] : [];
}

/**
 * Whether the owner can choose whose result comes next.
 */
function choosesResult({ canManage, currentHand: hand, match }: MatchView): boolean {
  const next = canManage && hand && match.status === MatchStatus.SCORING && nextToReport(hand);

  return !!next && stepToReport(hand, next, 1) !== null;
}

/**
 * The letters. Most also show beside the menu item or button they run.
 */
function lettersOf(view: MatchView, tableShown: boolean): Shortcut[] {
  const share: Shortcut = { does: 'keyboard.does.share', keys: ['L'] };

  if (!view.canManage) {
    return [share];
  }

  // Between hands J is a key of the owner's menu, so it works in any section.
  // It then adds players on the joining page, and does nothing in the phases of a hand.
  const { status } = view.match;
  const managesPlayers = status === MatchStatus.AWAITING;
  const addsPlayers =
    status === MatchStatus.PLAYERS_JOINING && tableShown && hasRoomForPlayer(view.match);
  const players: Shortcut = {
    does: managesPlayers ? 'players.manage' : 'keyboard.does.addPlayer',
    keys: ['J'],
  };

  return [
    ...(managesPlayers || addsPlayers ? [players] : []),
    { does: 'owner.editSettings', keys: ['C'] },
    // A development tool, as in the owner's menu (OwnerMenu).
    ...(import.meta.env.DEV
      ? [{ does: 'owner.changeStatus', keys: ['S'] } satisfies Shortcut]
      : []),
    share,
    ...(tableShown && view.currentHand
      ? [{ does: 'owner.cancelHand', keys: ['X'] } satisfies Shortcut]
      : []),
    { does: 'owner.close', keys: ['E'] },
  ];
}

/**
 * The keys that do something for this person right now. `reordering` tells the
 * table order is still being saved, which holds the deal. `tableShown` is off
 * when a phone shows another section, where the keys of the table do nothing.
 */
export function shortcutsFor(
  view: MatchView,
  { reordering = false, tableShown = true }: { reordering?: boolean; tableShown?: boolean } = {},
): Shortcut[] {
  const entry = tableShown ? entryOf(view) : null;
  const action = tableShown && !entry ? phaseActionOf(view, reordering) : null;

  return [
    ...(entry ? [{ does: entry.number, keys: ['0 a 9'] }] : []),
    ...(entry ? [{ does: entry.confirms, keys: ['Enter'] }] : []),
    ...(action ? [{ does: action, keys: [CTRL_ENTER] }] : []),
    ...(entry
      ? ([
          { does: 'keyboard.does.step', keys: ['←', '→', '↑', '↓'] },
          { does: 'keyboard.does.ends', keys: ['Home', 'End'] },
        ] satisfies Shortcut[])
      : []),
    ...(tableShown && choosesResult(view)
      ? [{ does: 'keyboard.does.choosePlayer', keys: ['Page Up', 'Page Down'] } satisfies Shortcut]
      : []),
    ...(tableShown ? backspaceOf(view, entry) : []),
    ...lettersOf(view, tableShown),
    { does: 'keyboard.does.close', keys: ['Esc'] },
    { does: 'keyboard.does.help', keys: ['?'] },
  ];
}
