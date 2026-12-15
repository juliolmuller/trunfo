import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';

import { PlayingCard } from '../../cards/PlayingCard';
import { t } from '../../i18n/t';

export function NotFoundPage({
  title = t('app.notFound.title'),
  body = t('app.notFound.body'),
}: {
  body?: string;
  title?: string;
}): ReactNode {
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', py: 8 }}>
      <Stack direction="row" spacing={-2}>
        <PlayingCard width={64} value={4} suit="blue" sx={{ rotate: '-10deg' }} />
        <PlayingCard width={64} value={0} suit="red" sx={{ zIndex: 1 }} />
        <PlayingCard width={64} value={4} suit="green" sx={{ rotate: '10deg' }} />
      </Stack>
      <Typography variant="h2" component="h1">
        {title}
      </Typography>
      <Typography sx={{ color: 'text.secondary' }}>{body}</Typography>
      <Button variant="contained" component={RouterLink} to="/">
        {t('app.backHome')}
      </Button>
    </Stack>
  );
}

export default NotFoundPage;
