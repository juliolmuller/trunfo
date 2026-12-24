import { POINTS_PER_TRICK } from '~/domain/scoring';

const MAX_STEPS = 4;

/**
 * The round scores to mark on the axis of a chart: evenly spaced, 0 among them,
 * and wide enough to hold every one of `scores`.
 */
export function scoreTicks(scores: readonly number[]): number[] {
  const lowest = Math.min(0, ...scores);
  const highest = Math.max(0, ...scores);
  let step = POINTS_PER_TRICK;

  // 10, 20, 50, 100, 200, 500…
  for (
    let factor = 0;
    Math.ceil(highest / step) - Math.floor(lowest / step) > MAX_STEPS;
    factor += 1
  ) {
    step *= factor % 3 === 1 ? 2.5 : 2;
  }

  const first = Math.floor(lowest / step);
  const last = Math.max(first + 1, Math.ceil(highest / step));

  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}
