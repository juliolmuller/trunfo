import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type MatchPlayer } from '~/domain/types';

import { PlayingCard } from '../cards/PlayingCard';
import { t } from '../i18n/t';
import { suitForSeat } from '../theme/theme';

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
 * A player shown as their seat card, an Elfer Raus card with their seat number
 * in one of the four deck colors, next to their name.
 */
export function PlayerBadge({
  player,
  isMe = false,
  caption,
  size = 'medium',
}: PlayerBadgeProps): ReactNode {
  const cardWidth = size === 'small' ? 26 : 34;

  return (
    <Stack
      direction="row"
      spacing={1.25}
      sx={{ alignItems: 'center', minWidth: 0, opacity: player.active ? 1 : 0.6 }}
    >
      <Box sx={{ position: 'relative', flexShrink: 0 }}>
        <PlayingCard width={cardWidth} value={player.seat} suit={suitForSeat(player.seat)} simple />
        {player.photoURL && (
          <Avatar
            src={player.photoURL}
            alt=""
            slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
            sx={{
              position: 'absolute',
              right: -6,
              bottom: -4,
              width: 18,
              height: 18,
              border: 2,
              borderColor: 'background.paper',
            }}
          />
        )}
      </Box>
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
