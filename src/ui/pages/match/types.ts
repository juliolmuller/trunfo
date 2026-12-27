import { type ScoreboardRow } from '~/domain/scoreboard';
import { type Hand, type Match, type MatchPlayer, type User } from '~/domain/types';

/**
 * Everything a part of the match page needs to render and act.
 */
export interface MatchView {
  /**
   * The owner, while the match is not closed.
   */
  canManage: boolean;
  /**
   * The hand in progress, if any.
   */
  currentHand: Hand | null;
  hands: Hand[];
  isOwner: boolean;
  match: Match;
  /**
   * The player the signed-in user controls, if they play in this match.
   */
  me: MatchPlayer | null;
  playerById: (playerId: string) => MatchPlayer | undefined;
  rows: ScoreboardRow[];
  user: null | User;
}

/**
 * What each of the owner's dialogs on the match page needs.
 */
export interface OwnerDialogProps {
  /**
   * Closes this opening of the dialog, once a save started now succeeds.
   */
  closer: () => () => void;
  onClose: () => void;
  view: MatchView;
}
