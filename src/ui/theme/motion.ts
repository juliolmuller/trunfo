import { keyframes } from '@mui/material/styles';

/**
 * The motion of Material 3 on Android, with the values of its component library
 * (https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md).
 */

/**
 * `motionDurationLong1`, the length of a change of page.
 */
export const PAGE_MOTION_MS = 450;

/**
 * `motionDurationMedium2`, the length of a change of tab.
 */
export const TAB_MOTION_MS = 300;

/**
 * `motionDurationLong4`, the length of a change in the ranking, long enough to
 * follow who passed whom while the scores count up.
 */
export const RANKING_MOTION_MS = 600;

/**
 * When the old page is gone and the new one starts to show: the 35% of the
 * motion that the library fades at, reached this early with its easing.
 */
export const FADE_OUT_MS = 70;

/**
 * How far a page slides while it fades.
 */
export const SLIDE_DISTANCE = '30px';

/**
 * `motionEasingEmphasized`, for what starts and ends on screen. Its path has
 * two curves, which CSS can only follow point by point.
 */
export const EMPHASIZED =
  'linear(0 0%, 0.022 5.2%, 0.073 9%, 0.164 12.5%, 0.265 14.9%, 0.4 16.7%, 0.519 18%, 0.624 19.7%, 0.715 22.3%, 0.793 26.2%, 0.885 35.3%, 0.965 55.9%, 1 100%)';

/**
 * Material's `FastOutSlowIn`, for what moves across the screen and has to be
 * followed: `EMPHASIZED` covers most of the way in its first frames. A plain
 * curve also works in `Element.animate` everywhere, which throws on a
 * `linear()` that the browser doesn't know, while CSS only ignores it.
 */
export const FAST_OUT_SLOW_IN = 'cubic-bezier(0.4, 0, 0.2, 1)';

/**
 * `motionEasingEmphasizedDecelerate`, for what enters the screen.
 */
export const EMPHASIZED_DECELERATE = 'cubic-bezier(0.05, 0.7, 0.1, 1)';

const appear = keyframes`
  from { opacity: 0; }
`;

/**
 * The animation of anything that stands for content still loading: it shows up
 * only after a while, since one shown for an instant reads as a flicker.
 */
export function loaderAppear(delayMs = 400): string {
  return `${appear} 200ms linear ${delayMs}ms backwards`;
}
