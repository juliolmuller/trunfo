import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type MatchPlayer } from '~/domain/types';

import { t } from '../i18n/t';
import { PlayerAvatar } from './PlayerAvatar';

export interface PlayerBadgeProps {
  /**
   * Extra line under the name.
   */
  caption?: ReactNode;
  /**
   * Marks the signed-in user's own player.
   */
  isMe?: boolean;
  player: MatchPlayer;
  size?: 'medium' | 'small';
}

/**
 * A player shown as their avatar next to their name.
 */
export function PlayerBadge({
  player,
  isMe = false,
  caption,
  size = 'medium',
}: PlayerBadgeProps): ReactNode {
  return (
    <Stack
      direction="row"
      spacing={1.25}
      sx={{ alignItems: 'center', minWidth: 0, opacity: player.active ? 1 : 0.6 }}
    >
      <PlayerAvatar person={player} size={size === 'small' ? 30 : 40} />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant={size === 'small' ? 'body2' : 'body1'}
          sx={{
            fontWeight: 600,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {player.name}
          {isMe && (
            <Typography
              component="span"
              variant="body2"
              sx={{ color: 'text.secondary', fontWeight: 500 }}
            >
              {` (${t('common.you')})`}
            </Typography>
          )}
        </Typography>
        {(!!caption || !player.active) && (
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
            {player.active ? caption : t('players.left')}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}
