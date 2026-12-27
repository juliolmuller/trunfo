import { createBrowserRouter } from 'react-router';

import { PageLoader } from './components/PageLoader';
import { AppLayout, type RouteHandle } from './layout/AppLayout';
import { leavePopState } from './layout/pageMotion';
import { RouteError } from './layout/RouteError';
import { takeMatchPass } from './pages/match/matchPass';

/**
 * Routes are split by page, so a phone downloads only the screen it opens.
 */
export const router = createBrowserRouter([
  {
    Component: AppLayout,
    // Shown while the first page's code loads, before AppLayout can mount.
    HydrateFallback: PageLoader,
    // Lets the back button animate too.
    loader: leavePopState,
    shouldRevalidate: () => true,
    children: [
      {
        ErrorBoundary: RouteError,
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import('./pages/home/HomePage')).default }),
          },
          {
            path: 'matches/new',
            lazy: async () => ({
              Component: (await import('./pages/new-match/NewMatchPage')).default,
            }),
          },
          {
            path: 'matches/:matchId',
            // The code in the address of a QR code never stays in it.
            loader: takeMatchPass,
            // The scoreboard is a side panel at the left edge of the screen.
            handle: { fullBleed: true } satisfies RouteHandle,
            lazy: async () => ({ Component: (await import('./pages/match/MatchPage')).default }),
          },
          {
            path: 'matches/:matchId/players/:playerId',
            lazy: async () => ({ Component: (await import('./pages/player/PlayerPage')).default }),
          },
          {
            path: '*',
            lazy: async () => ({
              Component: (await import('./pages/not-found/NotFoundPage')).default,
            }),
          },
        ],
      },
    ],
  },
]);
