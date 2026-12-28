import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { PlayingCard } from '../cards/PlayingCard';
import { t } from '../i18n/t';
import { loaderAppear } from '../theme/motion';

const flip = keyframes`
  0%, 15% { transform: rotateY(0deg); }
  50%, 65% { transform: rotateY(180deg); }
  100% { transform: rotateY(360deg); }
`;

/**
 * A card turning over while a page loads, if that takes more than an instant.
 */
export function PageLoader({
  delayMs,
  label = t('app.loading'),
}: {
  /**
   * How long to wait before it shows.
   */
  delayMs?: number;
  label?: string;
}): ReactNode {
  return (
    <Box
      role="progressbar"
      aria-label={label}
      sx={{
        display: 'grid',
        placeItems: 'center',
        py: 10,
        gap: 2,
        animation: loaderAppear(delayMs),
      }}
    >
      <Box sx={{ perspective: '600px' }}>
        <Box sx={{ animation: `${flip} 1.6s ease-in-out infinite`, transformStyle: 'preserve-3d' }}>
          <PlayingCard width={56} faceDown />
        </Box>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
    </Box>
  );
}
