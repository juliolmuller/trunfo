import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react';

import { useEntryRef } from '../../layout/useEntryState';
import { FAST_OUT_SLOW_IN, RANKING_MOTION_MS, TAB_MOTION_MS } from '../../theme/motion';

/**
 * Player ids, from the first place to the last.
 */
type Ranking = readonly string[];

const SeenRankingContext = createContext<null | RefObject<null | Ranking>>(null);

/**
 * Remembers the ranking the person last saw on the page, since on phones the
 * scoreboard isn't there while the hand that changes it is played. Until they
 * open it, that is the one the page opened with. It is kept for when they come
 * back to the page too, as from the page of a hand they corrected.
 */
export function RankingMotionProvider({
  children,
  ranking,
}: {
  children: ReactNode;
  ranking: Ranking | undefined;
}): ReactNode {
  const seenRef = useEntryRef<Ranking>('match.ranking');

  // A scoreboard already on the page has set it, as its effects run first.
  useLayoutEffect(() => {
    seenRef.current ??= ranking ?? null;
  }, [ranking, seenRef]);

  return <SeenRankingContext value={seenRef}>{children}</SeenRankingContext>;
}

/**
 * How far each row is from the first one, with the rows in this order.
 */
function placesOf(order: Ranking, heights: ReadonlyMap<string, number>): Map<string, number> {
  let top = 0;

  return new Map(
    order.map((id) => {
      const place = top;

      top += heights.get(id) ?? 0;

      return [id, place];
    }),
  );
}

/**
 * Slides each row of a scoreboard to its new place when the ranking changes,
 * instead of having it jump there. The rows must be in the order of `ranking`.
 * Returns the ref of the element that holds them.
 *
 * The rows are already in their new places when this runs, so each one starts
 * moved back to where it was, and the browser takes it from there.
 */
export function useRankingMotion(ranking: Ranking): RefObject<HTMLTableSectionElement | null> {
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const ownSeenRef = useRef<null | Ranking>(null);
  const seenRef = useContext(SeenRankingContext) ?? ownSeenRef;
  const openedRef = useRef(false);
  const motionsRef = useRef(new Map<string, Animation>());

  useLayoutEffect(() => {
    const seen = seenRef.current;
    const opening = !openedRef.current;

    openedRef.current = true;
    seenRef.current = ranking;

    if (!seen || !bodyRef.current) {
      return;
    }

    // Someone who joins, leaves or is only now listed has no place to come from,
    // and doesn't make the others move by themselves.
    const before = seen.filter((id) => ranking.includes(id));
    const after = ranking.filter((id) => seen.includes(id));

    if (
      after.every((id, index) => id === before[index])
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const rows = [...bodyRef.current.rows];
    // Rows aren't all as tall, as those of who left have one more line. These
    // heights aren't affected by the motion of the tab, unlike the boxes on screen.
    const heights = new Map(
      rows.map((row, index) => [ranking[index]!, parseFloat(getComputedStyle(row).height)]),
    );
    const places = placesOf(ranking, heights);
    const oldPlaces = placesOf(before, heights);

    rows.forEach((row, index) => {
      const id = ranking[index]!;
      const from = oldPlaces.get(id);

      if (from === undefined) {
        return;
      }

      const running = motionsRef.current.get(id);
      // How far a row still on the move is from the place it was going to.
      const left =
        running?.playState === 'running'
          ? new DOMMatrixReadOnly(getComputedStyle(row).transform).m42
          : 0;
      const distance = from - places.get(id)! + left;

      running?.cancel();
      motionsRef.current.delete(id);

      // Less than a pixel is only the rounding of the heights.
      if (Math.abs(distance) >= 1) {
        motionsRef.current.set(
          id,
          row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
            // On phones the tab fades in first, with the ranking as it was.
            delay: opening ? TAB_MOTION_MS : 0,
            duration: RANKING_MOTION_MS,
            easing: FAST_OUT_SLOW_IN,
            fill: 'backwards',
          }),
        );
      }
    });
  }, [ranking, seenRef]);

  return bodyRef;
}
