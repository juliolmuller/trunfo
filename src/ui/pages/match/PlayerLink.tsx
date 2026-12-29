import { createContext, type ReactNode, useContext, useMemo } from 'react';

import { PlayerBadge, type PlayerBadgeProps } from '../../components/PlayerBadge';
import { type SubpageState } from './subpageState';

const FROM_MATCH: SubpageState = { from: 'match' };

const LinkedMatchContext = createContext<{ from: SubpageState; matchId: string | undefined }>({
  from: FROM_MATCH,
  matchId: undefined,
});

/**
 * Makes every `LinkedPlayerBadge` inside open the page of its player. Without a
 * `matchId`, such as before the first closed hand, when a player has nothing to
 * show yet, they are plain badges.
 */
export function PlayerLinks({
  children,
  from = FROM_MATCH,
  matchId,
}: {
  children: ReactNode;
  /**
   * The page the links are on, which the player's page leads back to.
   */
  from?: SubpageState;
  matchId: string | undefined;
}): ReactNode {
  const value = useMemo(() => ({ from, matchId }), [from, matchId]);

  return <LinkedMatchContext value={value}>{children}</LinkedMatchContext>;
}

/**
 * A player in any list of the match, whose name opens their page.
 */
export function LinkedPlayerBadge({
  cover = false,
  ...props
}: {
  /**
   * Also opens the page from the rest of the positioned box around the badge.
   */
  cover?: boolean;
} & Omit<PlayerBadgeProps, 'link'>): ReactNode {
  const { from, matchId } = useContext(LinkedMatchContext);

  return (
    <PlayerBadge
      {...props}
      link={
        matchId === undefined
          ? undefined
          : {
              cover,
              state: from,
              to: `/matches/${matchId}/players/${props.player.id}`,
            }
      }
    />
  );
}
