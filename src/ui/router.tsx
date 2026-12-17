import { createBrowserRouter } from 'react-router';

import { PageLoader } from './components/PageLoader';
import { AppLayout } from './layout/AppLayout';
import { RouteError } from './layout/RouteError';

/**
 * Routes are split by page, so a phone downloads only the screen it opens.
 */
export const router = createBrowserRouter([
  {
    Component: AppLayout,
    // Shown while the first page's code loads, before AppLayout can mount.
    HydrateFallback: PageLoader,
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
            lazy: async () => ({ Component: (await import('./pages/match/MatchPage')).default }),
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
