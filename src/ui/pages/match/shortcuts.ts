import { canPlaceOwnBid, canReportOwnTricks } from '~/domain/permissions';
import { nextToReport } from '~/domain/reporting';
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

  return match.status === MatchStatus.AWAITING && view.canManage
    ? { confirms: 'awaiting.deal', number: 'keyboard.does.cards' }
    : null;
}

/**
 * What Enter moves on to in each phase, for the owner.
 */
const PHASE_ACTIONS: Partial<Record<MatchStatus, MessageKey>> = {
  [MatchStatus.BIDDING]: 'bidding.start',
  [MatchStatus.PLAYERS_JOINING]: 'players.start',
  [MatchStatus.PLAYING]: 'playing.collect',
  [MatchStatus.SCORING]: 'scoring.close',
};

/**
 * The keys that do something for this person right now.
 */
export function shortcutsFor(view: MatchView): Shortcut[] {
  const entry = entryOf(view);
  const enter = entry?.confirms ?? (view.canManage ? PHASE_ACTIONS[view.match.status] : undefined);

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
