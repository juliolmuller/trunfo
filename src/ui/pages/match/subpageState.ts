/**
 * What the link to a page inside a match, such as a player's or a hand's, keeps
 * in the history: the page right before it. Going back returns to that page as
 * it was, the open tab of the match included.
 */
export type SubpageState = { from: 'hand'; handId: string; number: number } | { from: 'match' };
