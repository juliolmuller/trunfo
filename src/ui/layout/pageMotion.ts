import { type NavigationType } from 'react-router';

/**
 * How one page gives way to the next: deeper into the app, back towards the
 * home page, or not at all, when the browser already animated it.
 */
export type PageMotion = 'back' | 'forward' | 'none';

export interface Navigation {
  action: `${NavigationType}`;
  /**
   * Whether the browser drew its own transition, as for a swipe back.
   */
  animatedByBrowser: boolean;
  /**
   * The path of the page being left.
   */
  from: string;
  /**
   * The path of the page being opened.
   */
  pathname: string;
  /**
   * How many entries of the history were crossed, negative towards older ones.
   */
  steps: number;
}

/**
 * Which way a navigation goes. The browser's buttons follow the history. A link
 * to the home page, or to the page the current one belongs to, goes up, like
 * the up arrow of an Android app, and any other link goes deeper.
 */
export function pageMotion({
  action,
  animatedByBrowser,
  from,
  pathname,
  steps,
}: Navigation): PageMotion {
  if (action === 'POP') {
    if (animatedByBrowser) {
      return 'none';
    }

    return steps > 0 ? 'forward' : 'back';
  }

  return pathname === '/' || from.startsWith(`${pathname}/`) ? 'back' : 'forward';
}

let animatedByBrowser = false;
let openedByBrowser = false;

// Caught before the router's own listener, which navigates right away.
window.addEventListener(
  'popstate',
  (event) => {
    animatedByBrowser = event.hasUAVisualTransition;
    // The loaders of the page start within the event.
    openedByBrowser = animatedByBrowser;
    setTimeout(() => {
      openedByBrowser = false;
    });
  },
  { capture: true },
);

export function isAnimatedByBrowser(): boolean {
  return animatedByBrowser;
}

/**
 * How long a page may keep the previous one on screen while its data loads. Up
 * to a second, a person feels they are still in control
 * (https://www.nngroup.com/articles/response-times-3-important-limits/).
 */
const HOLD_MS = 800;

/**
 * The same for the first page, which comes after a loader and not a page: it
 * may as well wait longer and show up whole.
 */
const FIRST_HOLD_MS = 3_000;

let firstOpened = false;

/**
 * Puts a navigation off until the page has its data, so it opens complete
 * instead of flashing a loader. A slow load opens the page anyway, with its own
 * loader. A page the browser already animated is never held up, as the old one
 * would show again. The load goes on either way.
 */
export async function holdPage(load: () => Promise<unknown>): Promise<null> {
  const loaded = load().catch((error: unknown) => {
    console.error('[route] could not load ahead', error);
  });

  if (openedByBrowser) {
    return null;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;

  await Promise.race([
    loaded,
    new Promise((resolve) => {
      timer = setTimeout(resolve, firstOpened ? HOLD_MS : FIRST_HOLD_MS);
    }),
  ]);
  clearTimeout(timer);
  firstOpened = true;

  return null;
}

/**
 * A route loader that has nothing to load: it puts the navigation off until the
 * browser is done with its `popstate` event. React renders at once whatever
 * starts within that event and skips its view transition, which would leave the
 * back button without one. A transition the browser drew itself isn't held up,
 * so the old page never shows again after it.
 */
export async function leavePopState(): Promise<null> {
  if (!animatedByBrowser) {
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
  }

  return null;
}
