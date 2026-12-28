import { type Match } from '~/domain/types';

import { type LiveSource } from '../live';
import { matchesToFollowSource, myMatchesSource, offeredMatchesSource } from '../matchSources';
import { useLive } from './useLive';

export interface MyMatchesState {
  /**
   * The last failure. Until a read works again, the list keeps what it last
   * had.
   */
  error: Error | null;
  matches: Match[] | undefined;
}

function useMatchList(
  source: LiveSource<Match[]>,
  userId: null | string | undefined,
): MyMatchesState {
  const { data, error } = useLive(source, userId);

  return { matches: data, error };
}

/**
 * The signed-in user's matches, live.
 */
export function useMyMatches(userId: null | string | undefined): MyMatchesState {
  return useMatchList(myMatchesSource, userId);
}

/**
 * The matches offered to the signed-in user, pending their answer, live.
 */
export function useOfferedMatches(userId: null | string | undefined): MyMatchesState {
  return useMatchList(offeredMatchesSource, userId);
}

/**
 * The matches in progress the signed-in user can follow besides their own,
 * live.
 */
export function useMatchesToFollow(userId: null | string | undefined): MyMatchesState {
  return useMatchList(matchesToFollowSource, userId);
}
