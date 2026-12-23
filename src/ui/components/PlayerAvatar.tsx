import Avatar, { type AvatarProps } from '@mui/material/Avatar';
import { type ReactNode } from 'react';

import { type PlayerKind } from '~/domain/types';

import { suitFor } from '../theme/theme';
import { initials } from './initials';

export interface PlayerAvatarProps extends Omit<
  AvatarProps,
  'alt' | 'children' | 'color' | 'slotProps' | 'src'
> {
  /**
   * The player, or the user behind them: a user's player has the user's id.
   * Guests are shown by their initials even if their record holds a photo.
   */
  person: { id: string; kind?: PlayerKind; name: string; photoURL: null | string };
  /**
   * Diameter in pixels.
   */
  size?: number;
}

/**
 * The picture that identifies a person in the whole app: their photo or, when
 * they have none or it fails to load, their initials on one of the four deck
 * colors. Decorative, so always show the person's name with it.
 */
export function PlayerAvatar({ person, size = 40, sx, ...props }: PlayerAvatarProps): ReactNode {
  const photoURL = person.kind === 'guest' ? null : person.photoURL;

  return (
    <Avatar
      aria-hidden
      src={photoURL ?? undefined}
      alt=""
      slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
      sx={[
        (theme) => ({
          'width': size,
          'height': size,
          'flexShrink': 0,
          'fontSize': size * 0.4,
          'fontWeight': 700,
          'lineHeight': 1,
          'color': 'felt.contrastText',
          'bgcolor': theme.palette.suitText[suitFor(person.id)],
          // Generated avatars are transparent drawings, some in black lines:
          // they need a light background in both themes, tinted so it stands
          // out from the light theme's paper.
          '& .MuiAvatar-img': {
            bgcolor: `color-mix(in srgb, ${theme.palette.suitText[suitFor(person.id)]} 22%, ${theme.palette.felt.contrastText})`,
          },
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      {initials(person.name)}
    </Avatar>
  );
}
