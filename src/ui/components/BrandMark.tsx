import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { PlayingCard } from '../cards/PlayingCard';
import { t } from '../i18n/t';

export function BrandMark(): ReactNode {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box sx={{ position: 'relative', width: 34, height: 36 }}>
        <PlayingCard
          width={22}
          faceDown
          sx={{ position: 'absolute', left: 0, top: 2, rotate: '-12deg' }}
        />
        <PlayingCard
          width={22}
          value={11}
          suit="red"
          simple
          sx={{ position: 'absolute', left: 10, top: 0, rotate: '8deg' }}
        />
      </Box>
      <Typography variant="h4" component="span" sx={{ fontSize: '1.35rem' }}>
        {t('app.name')}
      </Typography>
    </Box>
  );
}
