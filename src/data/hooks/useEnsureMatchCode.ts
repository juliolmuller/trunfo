import { useEffect } from 'react';

import { type Match } from '~/domain/types';

import { assignMatchCode } from '../matches';

/**
 * Gives a match created before codes existed its code, once its owner opens it
 * while players are joining (`isOwner`): only the owner may write it. A failure
 * leaves the match without a code until the next visit; its link works all the
 * same.
 */
export function useEnsureMatchCode(match: Match, isOwner: boolean): void {
  const missing = isOwner && match.code === null;

  useEffect(() => {
    if (missing) {
      assignMatchCode(match.id).catch((error: unknown) => {
        console.error('[match] could not assign a code', error);
      });
    }
  }, [match.id, missing]);
}
