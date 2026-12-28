import Circle from '@mui/icons-material/Circle';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type Connected } from '~/domain/presence';

import { t, tp } from '../../i18n/t';

/**
 * About as wide as most counts, so the room it takes has the right lines.
 */
const PLACEHOLDER: Connected = { players: 1, spectators: 0 };

/**
 * How many players and spectators have the match open, for everyone following
 * it (docs/decisions.md#d42-everyone-sees-how-many-people-follow-a-match).
 * While it isn't known, only its room is there: on a phone it may take a line
 * of its own, and showing up later would move the page below it under a
 * finger.
 */
export function ConnectedCount({
  connected,
}: {
  /**
   * `null` while it isn't known who is connected.
   */
  connected: Connected | null;
}): ReactNode {
  const { players, spectators } = connected ?? PLACEHOLDER;

  return (
    <Typography
      variant="caption"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        color: 'text.secondary',
        visibility: connected ? undefined : 'hidden',
      }}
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
