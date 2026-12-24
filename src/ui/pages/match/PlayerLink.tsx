import { createContext, type ReactNode, useContext } from 'react';

import { PlayerBadge, type PlayerBadgeProps } from '../../components/PlayerBadge';
import { type PlayerPageState } from '../player/playerPageState';

const LinkedMatchContext = createContext<string | undefined>(undefined);

/**
 * Makes every `LinkedPlayerBadge` inside open the page of its player. Without a
 * `matchId`, such as before the first closed hand, when a player has nothing to
 * show yet, they are plain badges.
 */
export function PlayerLinks({
  children,
  matchId,
}: {
  children: ReactNode;
  matchId: string | undefined;
}): ReactNode {
  return <LinkedMatchContext value={matchId}>{children}</LinkedMatchContext>;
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
  const matchId = useContext(LinkedMatchContext);

  return (
    <PlayerBadge
      {...props}
      link={
        matchId === undefined
          ? undefined
          : {
              cover,
              state: { fromMatch: true } satisfies PlayerPageState,
              to: `/matches/${matchId}/players/${props.player.id}`,
            }
      }
    />
  );
}
