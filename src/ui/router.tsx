import { type ComponentType } from 'react';
import { createBrowserRouter, type LoaderFunctionArgs } from 'react-router';

import { loadHome, loadMatch, loadSession } from '~/data/preload';

import { AppLayout, FirstPageLoader, type RouteHandle } from './layout/AppLayout';
import { holdPage, leavePopState } from './layout/pageMotion';
import { RouteError } from './layout/RouteError';
import { takeMatchPass } from './pages/match/matchPass';

/**
 * Routes are split by page, so a phone starts with only the screen it opens.
 */
const pages = {
  hand: () => import('./pages/hand/HandPage'),
  home: () => import('./pages/home/HomePage'),
  match: () => import('./pages/match/MatchPage'),
  newMatch: () => import('./pages/new-match/NewMatchPage'),
  notFound: () => import('./pages/not-found/NotFoundPage'),
  player: () => import('./pages/player/PlayerPage'),
};

/**
 * Brings the code of the other pages in the background, so opening them never
 * waits for it. One that fails is asked for again when its page opens.
 */
export function preloadPages(): void {
  Object.values(pages).forEach((load) => {
    load().catch(() => undefined);
  });
}

const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

/**
 * A page opens with its data already there, and stays live from then on
 * (docs/decisions.md#d49-pages-open-with-their-data).
 */
const matchLoader = ({ params }: LoaderFunctionArgs): Promise<null> =>
  holdPage(() => loadMatch(params['matchId'] ?? ''));

export const router = createBrowserRouter([
  {
    Component: AppLayout,
    // Shown while the first page's code and data load, before AppLayout mounts.
    HydrateFallback: FirstPageLoader,
    loader: () =>
      Promise.all([
        // Lets the back button animate too.
        leavePopState(),
        holdPage(loadSession),
      ]),
    shouldRevalidate: () => true,
    children: [
      {
        ErrorBoundary: RouteError,
        children: [
          {
            index: true,
            loader: () => holdPage(loadHome),
            lazy: page(pages.home),
          },
          {
            path: 'matches/new',
            lazy: page(pages.newMatch),
          },
          {
            path: 'matches/:matchId',
            // The code in the address of a QR code never stays in it.
            loader: (args) => takeMatchPass(args) ?? matchLoader(args),
            // The scoreboard is a side panel at the left edge of the screen.
            handle: { fullBleed: true } satisfies RouteHandle,
            lazy: page(pages.match),
          },
          {
            path: 'matches/:matchId/hands/:handId',
            loader: matchLoader,
            lazy: page(pages.hand),
          },
          {
            path: 'matches/:matchId/players/:playerId',
            loader: matchLoader,
            lazy: page(pages.player),
          },
          {
            path: '*',
            lazy: page(pages.notFound),
          },
        ],
      },
    ],
  },
]);
