import { useEffect } from 'react';

import { assignMatchCode } from '../matches';
import { matchCodeSource } from '../matchSources';
import { useLive } from './useLive';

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
  const { data: code, error } = useLive(matchCodeSource, canSee ? matchId : null);

  useEffect(() => {
    if (!canSee) {
      matchCodeSource.forget(matchId);
    }
  }, [canSee, matchId]);

  useEffect(() => {
    if (code === null && isOwner) {
      assignMatchCode(matchId).catch((assignError: unknown) => {
        console.error('[match] could not assign a code', assignError);
      });
    }
  }, [code, isOwner, matchId]);

  useEffect(() => {
    if (error) {
      console.error('[match] could not read the code', error);
    }
  }, [error]);

  // Someone taken off the table while the page was closed may still have the code
  // from before, but can't read it again.
  return error ? null : (code ?? null);
}
