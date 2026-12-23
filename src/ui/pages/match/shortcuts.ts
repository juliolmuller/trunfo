import { bidsProblem } from '~/domain/bidding';
import { canPlaceOwnBid, canReportOwnTricks } from '~/domain/permissions';
import { activePlayers } from '~/domain/players';
import { nextToReport, scoringProblem } from '~/domain/reporting';
import { MIN_PLAYERS } from '~/domain/settings';
import { MatchStatus } from '~/domain/types';

import { type MessageKey } from '../../i18n/t';
import { type MatchView } from './types';

export interface Shortcut {
  does: MessageKey;
  keys: string[];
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
 * What Enter moves the match on to, for the owner, while the button of the
 * phase is enabled.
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
 * The keys that do something for this person right now. `reordering` tells the
 * table order is still being saved, which holds the deal.
 */
export function shortcutsFor(
  view: MatchView,
  { reordering = false }: { reordering?: boolean } = {},
): Shortcut[] {
  const entry = entryOf(view);
  const enter = entry?.confirms ?? phaseActionOf(view, reordering);

  return [
    ...(entry ? [{ does: entry.number, keys: ['0 a 9'] }] : []),
    ...(enter ? [{ does: enter, keys: ['Enter'] }] : []),
    ...(entry
      ? ([
          { does: 'keyboard.does.step', keys: ['←', '→', '↑', '↓'] },
          { does: 'keyboard.does.ends', keys: ['Home', 'End'] },
          { does: 'keyboard.does.erase', keys: ['Backspace'] },
        ] satisfies Shortcut[])
      : []),
    { does: 'keyboard.does.close', keys: ['Esc'] },
    { does: 'keyboard.does.help', keys: ['?'] },
  ];
}
