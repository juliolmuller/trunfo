import Box, { type BoxProps } from '@mui/material/Box';
import { type ReactNode } from 'react';

import { type Suit } from '../theme/theme';
import { CardBack } from './CardBack';
import { CardFace } from './CardFace';

/**
 * Width ÷ height of a card.
 */
export const CARD_RATIO = 852 / 1284;

export interface PlayingCardProps extends Omit<BoxProps, 'children'> {
  /**
   * Shows the back. Changing it flips the card over.
   */
  faceDown?: boolean;
  /**
   * Accessible name. Without it, the card is decorative.
   */
  label?: string;
  simple?: boolean;
  suit?: Suit;
  value?: number | string;
  /**
   * Card width in pixels (or any CSS length).
   */
  width?: number | string;
}

/**
 * An Elfer Raus card that can flip between its back and its face, used for bids
 * and decoration. The flip respects `prefers-reduced-motion` through the
 * theme's global rule.
 */
export function PlayingCard({
  value = '',
  suit = 'red',
  faceDown = false,
  width = 64,
  simple,
  label,
  sx,
  ...props
}: PlayingCardProps): ReactNode {
  const small = typeof width === 'number' && width < 56;

  return (
    <Box
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      sx={[
        {
          width,
          aspectRatio: `${CARD_RATIO}`,
          perspective: '800px',
          flexShrink: 0,
          // The numerals are artwork: a tap or a drag must not select them as text.
          userSelect: 'none',
          filter: 'drop-shadow(0 2px 3px rgb(20 30 25 / 0.25))',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      <Box
        sx={{
          'position': 'relative',
          'width': '100%',
          'height': '100%',
          'transformStyle': 'preserve-3d',
          'transition': 'transform 520ms cubic-bezier(.2,.8,.25,1)',
          'transform': faceDown ? 'rotateY(180deg)' : 'none',
          '& > *': { position: 'absolute', inset: 0, backfaceVisibility: 'hidden' },
        }}
      >
        <Box>
          <CardFace value={value} suit={suit} simple={simple ?? small} />
        </Box>
        <Box sx={{ transform: 'rotateY(180deg)' }}>
          <CardBack />
        </Box>
      </Box>
    </Box>
  );
}
