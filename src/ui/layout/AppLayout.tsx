import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Toolbar from '@mui/material/Toolbar';
import { type ReactNode, Suspense } from 'react';
import { Outlet, Link as RouterLink, ScrollRestoration, useMatches } from 'react-router';

import { useOnline } from '~/data/hooks';

import { BrandMark } from '../components/BrandMark';
import { PageLoader } from '../components/PageLoader';
import { t } from '../i18n/t';
import { AccountMenu } from './AccountMenu';
import { AppBarActionsProvider, AppBarActionsSlot } from './AppBarActions';
import { AppPrompts } from './AppPrompts';
import { FIXED_LAYERS } from './fixedLayers';
import { PageContainer } from './PageContainer';
import { PageTransition } from './PageTransition';

/**
 * What a route can tell the layout through its `handle`.
 */
export interface RouteHandle {
  /**
   * The page lays itself out edge to edge, such as with a side panel, and
   * places its own content with `PageContainer`.
   */
  fullBleed?: boolean;
}

/**
 * The top bar with a page below it.
 */
function AppFrame({ children }: { children: ReactNode }): ReactNode {
  const online = useOnline();

  return (
    <AppBarActionsProvider>
      <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <Link
          href="#main"
          sx={{
            'position': 'absolute',
            'left': 8,
            'top': -48,
            'zIndex': 'tooltip',
            'bgcolor': 'background.paper',
            'p': 1,
            'borderRadius': 1,
            '&:focus': { top: 8 },
          }}
        >
          {t('app.skipToContent')}
        </Link>
        <AppBar
          position="sticky"
          color="transparent"
          elevation={0}
          sx={{
            backdropFilter: 'blur(12px)',
            bgcolor: 'color-mix(in srgb, var(--mui-palette-background-default) 82%, transparent)',
            borderBottom: 1,
            borderColor: 'divider',
            pt: 'env(safe-area-inset-top)',
            viewTransitionName: FIXED_LAYERS.appBar,
          }}
        >
          <Toolbar
            sx={{
              gap: 1,
              pl: 'max(16px, env(safe-area-inset-left))',
              pr: 'max(8px, env(safe-area-inset-right))',
            }}
          >
            <Link
              component={RouterLink}
              to="/"
              underline="none"
              color="inherit"
              aria-label={t('app.home')}
              sx={{ mr: 'auto' }}
            >
              <BrandMark />
            </Link>
            <AppBarActionsSlot />
            <AccountMenu />
          </Toolbar>
        </AppBar>
        {!online && (
          <Alert severity="warning" square sx={{ justifyContent: 'center' }}>
            {t('app.offline')}
          </Alert>
        )}
        <Box
          component="main"
          id="main"
          tabIndex={-1}
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            outline: 'none',
          }}
        >
          {children}
        </Box>
      </Box>
    </AppBarActionsProvider>
  );
}

/**
 * The app while its first page loads, in the same place where a page that takes
 * long to load says so.
 */
export function FirstPageLoader(): ReactNode {
  return (
    <AppFrame>
      <PageContainer>
        {/* Opening the app mostly takes less than this. */}
        <PageLoader delayMs={1_000} />
      </PageContainer>
    </AppFrame>
  );
}

export function AppLayout(): ReactNode {
  const fullBleed = useMatches().some(
    (match) => (match.handle as RouteHandle | undefined)?.fullBleed,
  );

  return (
    <>
      <AppFrame>
        <PageTransition>
          {/* One box around the whole page, so its parts move together. */}
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <Suspense
              fallback={
                <PageContainer>
                  <PageLoader />
                </PageContainer>
              }
            >
              {fullBleed ? (
                <Outlet />
              ) : (
                <PageContainer>
                  <Outlet />
                </PageContainer>
              )}
            </Suspense>
          </Box>
        </PageTransition>
      </AppFrame>
      <AppPrompts />
      {/* Every page opens at its top. Going back returns to where it was, as far
        as what the page shows at once reaches. */}
      <ScrollRestoration />
    </>
  );
}
