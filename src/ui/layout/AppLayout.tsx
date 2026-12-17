import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Toolbar from '@mui/material/Toolbar';
import { type ReactNode, Suspense } from 'react';
import { Outlet, Link as RouterLink } from 'react-router';

import { useOnline } from '~/data/hooks';

import { BrandMark } from '../components/BrandMark';
import { PageLoader } from '../components/PageLoader';
import { t } from '../i18n/t';
import { AccountMenu } from './AccountMenu';
import { UpdatePrompt } from './UpdatePrompt';

export function AppLayout(): ReactNode {
  const online = useOnline();

  return (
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
          <AccountMenu />
        </Toolbar>
      </AppBar>
      {!online && (
        <Alert severity="warning" square sx={{ justifyContent: 'center' }}>
          {t('app.offline')}
        </Alert>
      )}
      <Container
        component="main"
        id="main"
        tabIndex={-1}
        maxWidth="xl"
        sx={{
          flex: 1,
          py: { xs: 2, md: 4 },
          pb: 'calc(24px + env(safe-area-inset-bottom))',
          px: { xs: 'max(16px, env(safe-area-inset-left))', md: 4 },
          outline: 'none',
        }}
      >
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </Container>
      <UpdatePrompt />
    </Box>
  );
}
