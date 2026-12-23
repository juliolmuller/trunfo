import GlobalStyles from '@mui/material/GlobalStyles';
import { type ReactNode, useLayoutEffect, useRef, ViewTransition } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import {
  EMPHASIZED,
  EMPHASIZED_DECELERATE,
  FADE_OUT_MS,
  PAGE_MOTION_MS,
  SLIDE_DISTANCE,
} from '../theme/motion';
import { FIXED_LAYERS } from './fixedLayers';
import { isAnimatedByBrowser, pageMotion } from './pageMotion';

const PAGE_CLASS = 'trunfo-page';
const OLD_PAGE = `::view-transition-old(.${PAGE_CLASS})`;
const NEW_PAGE = `::view-transition-new(.${PAGE_CLASS})`;

const slide = (keyframes: string): string => `${keyframes} ${PAGE_MOTION_MS}ms ${EMPHASIZED} both`;
const fadeOut = `trunfo-page-fade-out ${FADE_OUT_MS}ms linear both`;
const fadeIn = `trunfo-page-fade-in ${PAGE_MOTION_MS - FADE_OUT_MS}ms ${EMPHASIZED_DECELERATE} ${FADE_OUT_MS}ms both`;

const styles = (
  <GlobalStyles
    styles={{
      '@keyframes trunfo-page-fade-out': { to: { opacity: 0 } },
      '@keyframes trunfo-page-fade-in': { from: { opacity: 0 } },
      '@keyframes trunfo-page-from-right': { from: { transform: `translateX(${SLIDE_DISTANCE})` } },
      '@keyframes trunfo-page-from-left': { from: { transform: `translateX(-${SLIDE_DISTANCE})` } },
      '@keyframes trunfo-page-to-right': { to: { transform: `translateX(${SLIDE_DISTANCE})` } },
      '@keyframes trunfo-page-to-left': { to: { transform: `translateX(-${SLIDE_DISTANCE})` } },
      // Taps reach the new page without waiting for the motion to end.
      '::view-transition': { pointerEvents: 'none' },
      [Object.values(FIXED_LAYERS)
        .map((name) => `::view-transition-group(${name})`)
        .join(', ')]: { zIndex: 1 },
      // A picture of the bar can't blur what is behind it, so its box does.
      [`::view-transition-group(${FIXED_LAYERS.appBar})`]: { backdropFilter: 'blur(12px)' },
      [OLD_PAGE]: { animation: `${slide('trunfo-page-to-left')}, ${fadeOut}` },
      [NEW_PAGE]: { animation: `${slide('trunfo-page-from-right')}, ${fadeIn}` },
      [`:root[data-page-motion="back"]${OLD_PAGE}`]: {
        animation: `${slide('trunfo-page-to-right')}, ${fadeOut}`,
      },
      [`:root[data-page-motion="back"]${NEW_PAGE}`]: {
        animation: `${slide('trunfo-page-from-left')}, ${fadeIn}`,
      },
      ':root[data-page-motion="none"]': {
        '&::view-transition-group(*), &::view-transition-old(*), &::view-transition-new(*)': {
          animation: 'none !important',
        },
      },
      '@media (prefers-reduced-motion: reduce)': {
        '::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*)': {
          animation: 'none !important',
        },
      },
    }}
  />
);

function historyIndex(): number {
  // Where React Router keeps the position of the entry in the history.
  return (window.history.state as { idx?: number } | null)?.idx ?? 0;
}

/**
 * Moves from one page to the next like an Android app: Material's shared axis,
 * where the old page slides a little and fades out as the new one slides in
 * from the side it comes from, the right going forward and the left going back.
 * Browsers without view transitions change the page at once.
 */
export function PageTransition({ children }: { children: ReactNode }): ReactNode {
  const location = useLocation();
  const action = useNavigationType();
  const lastIndex = useRef<null | number>(null);

  // Runs after the old page is captured and before anything moves.
  useLayoutEffect(() => {
    const index = historyIndex();

    document.documentElement.dataset['pageMotion'] = pageMotion({
      action,
      animatedByBrowser: isAnimatedByBrowser(),
      pathname: location.pathname,
      steps: index - (lastIndex.current ?? index),
    });
    lastIndex.current = index;
  }, [action, location]);

  return (
    <>
      {styles}
      {/* The key makes each page leave and enter with a box of its own, so a
        difference in height or scroll between them never shows as motion. */}
      <ViewTransition key={location.pathname} default="none" enter={PAGE_CLASS} exit={PAGE_CLASS}>
        {children}
      </ViewTransition>
    </>
  );
}
