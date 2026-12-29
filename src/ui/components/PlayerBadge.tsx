import ChevronRight from '@mui/icons-material/ChevronRight';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';
import { type LinkProps, Link as RouterLink } from 'react-router';

import { type MatchPlayer } from '~/domain/types';

import { t } from '../i18n/t';
import { PlayerAvatar } from './PlayerAvatar';

const NAME_CLASS = 'trunfo-player-name';

export interface PlayerBadgeProps {
  /**
   * Extra line under the name. Whoever left the match has that there instead.
   */
  caption?: ReactNode;
  /**
   * Marks the signed-in user's own player.
   */
  isMe?: boolean;
  /**
   * Opens this page when pressed, anywhere on the badge.
   */
  link?: {
    /**
     * Also opens it from anywhere in the closest positioned box around the
     * badge, such as its row.
     */
    cover?: boolean;
  } & Pick<LinkProps, 'state' | 'to'>;
  /**
   * Extra line under the name that stays after the player leaves the match.
   */
  note?: ReactNode;
  player: MatchPlayer;
  size?: 'medium' | 'small';
}

/**
 * A player shown as their avatar next to their name.
 */
export function PlayerBadge({
  player,
  isMe = false,
  link,
  caption,
  note,
  size = 'medium',
}: PlayerBadgeProps): ReactNode {
  const badge = (
    <Stack
      direction="row"
      spacing={1.25}
      sx={{ alignItems: 'center', minWidth: 0, opacity: player.active ? 1 : 0.6 }}
    >
      <PlayerAvatar person={player} size={size === 'small' ? 30 : 40} />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          className={NAME_CLASS}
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
        {!!note && (
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
            {note}
          </Typography>
        )}
      </Box>
      {link && (
        <ChevronRight
          sx={{ fontSize: 18, flexShrink: 0, ml: '2px !important', color: 'text.secondary' }}
        />
      )}
    </Stack>
  );

  if (!link) {
    return badge;
  }

  return (
    <Box
      component={RouterLink}
      to={link.to}
      state={link.state}
      sx={{
        'display': 'flex',
        'alignItems': 'center',
        'minWidth': 0,
        'borderRadius': 1,
        'color': 'inherit',
        'textDecoration': 'none',
        '@media (hover: hover)': { [`&:hover .${NAME_CLASS}`]: { textDecoration: 'underline' } },
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
        ...(link.cover
          ? { '&::after': { content: '""', position: 'absolute', inset: 0 } }
          : // As tall as a finger needs, without making the row taller.
            { minHeight: 48, my: -0.5 }),
      }}
    >
      {badge}
    </Box>
  );
}
