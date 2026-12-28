import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type DeckColor } from '~/domain/types';

import { CARD_RATIO } from '../cards/PlayingCard';
import { t } from '../i18n/t';

/**
 * A small card filled with a color of the deck, on the ivory edge every card
 * has, which keeps it visible in both themes. Decorative: the color is always
 * named beside it.
 */
export function ColorCard({ color, width }: { color: DeckColor; width: number }): ReactNode {
  return (
    <Box
      aria-hidden="true"
      sx={(theme) => ({
        width,
        aspectRatio: `${CARD_RATIO}`,
        flexShrink: 0,
        bgcolor: theme.palette.suit[color],
        border: `${Math.max(2, Math.round(width / 12))}px solid ${theme.palette.felt.contrastText}`,
        borderRadius: `${Math.round(width / 6)}px`,
        boxShadow: '0 0 0 1px rgb(20 30 25 / 0.25)',
      })}
    />
  );
}

/**
 * "Cor-trunfo: Azul", with a card of that color.
 */
export function TrumpColorLabel({ color }: { color: DeckColor }): ReactNode {
  return (
    <Stack component="span" direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
      <ColorCard color={color} width={14} />
      <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
        {t('trumpColor.current', { color: t(`trumpColor.${color}`) })}
      </Typography>
    </Stack>
  );
}
