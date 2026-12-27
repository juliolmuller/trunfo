import { useEffect, useState } from 'react';

import { assignMatchCode, subscribeMatchCode } from '../matches';

export interface MatchCodeOptions {
  /**
   * Whether the user may read the code: the security rules refuse anyone else.
   */
  canSee: boolean;
  isOwner: boolean;
}

/**
 * The code of a match, or `null` while it loads, for a match without one and
 * for someone who may not see it. The owner opening a match without a private
 * code gives it one, since only they may write it. A failure leaves the match
 * without a code until the next visit.
 */
export function useMatchCode(
  matchId: string,
  { canSee, isOwner }: MatchCodeOptions,
): null | string {
  const [seen, setSeen] = useState<{ code: null | string; matchId: string } | null>(null);

  useEffect(() => {
    if (!canSee) {
      return undefined;
    }

    return subscribeMatchCode(
      matchId,
      (code) => {
        setSeen({ code, matchId });

        if (code === null && isOwner) {
          assignMatchCode(matchId).catch((error: unknown) => {
            console.error('[match] could not assign a code', error);
          });
        }
      },
      (error) => {
        console.error('[match] could not read the code', error);
      },
    );
  }, [canSee, isOwner, matchId]);

  return canSee && seen?.matchId === matchId ? seen.code : null;
}
