import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useEffect } from 'react';
import { Link as RouterLink, useRouteError } from 'react-router';

import { PlayingCard } from '../cards/PlayingCard';
import { t } from '../i18n/t';

/**
 * Shown in place of a page that crashed, so one broken screen never blanks the
 * app.
 */
export function RouteError(): ReactNode {
  const error = useRouteError();

  useEffect(() => {
    console.error('[route] page crashed', error);
  }, [error]);

  return (
    <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', py: 8, px: 2 }}>
      <PlayingCard width={72} value="?" suit="orange" sx={{ rotate: '-8deg' }} />
      <Typography variant="h2" component="h1">
        {t('app.error.title')}
      </Typography>
      <Typography sx={{ color: 'text.secondary', maxWidth: 420 }}>{t('app.error.body')}</Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="contained" onClick={() => window.location.reload()}>
          {t('app.error.reload')}
        </Button>
        <Button component={RouterLink} to="/" reloadDocument>
          {t('app.backHome')}
        </Button>
      </Stack>
    </Stack>
  );
}
