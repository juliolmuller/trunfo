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

// Caught before the router's own listener, which navigates right away.
window.addEventListener(
  'popstate',
  (event) => {
    animatedByBrowser = event.hasUAVisualTransition;
  },
  { capture: true },
);

export function isAnimatedByBrowser(): boolean {
  return animatedByBrowser;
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
