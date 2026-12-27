import Circle from '@mui/icons-material/Circle';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type Connected } from '~/domain/presence';

import { t, tp } from '../../i18n/t';

/**
 * How many players and spectators have the match open, for everyone following
 * it (docs/decisions.md#d42-everyone-sees-how-many-people-follow-a-match).
 */
export function ConnectedCount({ connected }: { connected: Connected }): ReactNode {
  const { players, spectators } = connected;

  return (
    <Typography
      variant="caption"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}
    >
      <Circle aria-hidden sx={{ fontSize: '0.5rem', color: 'success.main' }} />
      {t('match.connected', {
        players:
          players === 0 ? t('match.connected.noPlayers') : tp('match.connected.players', players),
        spectators:
          spectators === 0
            ? t('match.connected.noSpectators')
            : tp('match.connected.spectators', spectators),
      })}
    </Typography>
  );
}
