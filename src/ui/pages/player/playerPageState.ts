/**
 * What the link to a player's page keeps in the history.
 */
export interface PlayerPageState {
  /**
   * Whether the match is the page right before this one, so going back returns
   * to it as it was, tab included.
   */
  fromMatch: boolean;
}
