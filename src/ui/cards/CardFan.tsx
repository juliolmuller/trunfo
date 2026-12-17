import Box, { type BoxProps } from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';
import { type ReactNode } from 'react';

import { type Suit } from '../theme/theme';
import { PlayingCard } from './PlayingCard';

const float = keyframes`
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -6px; }
`;

const dealIn = keyframes`
  from { opacity: 0; translate: 0 40px; rotate: 0deg; }
`;

export interface FanCard {
  faceDown?: boolean;
  suit?: Suit;
  value?: number | string;
}

export interface CardFanProps extends Omit<BoxProps, 'children'> {
  cards: FanCard[];
  cardWidth?: number;
  /**
   * Cards slide in one after another, as if dealt.
   */
  dealt?: boolean;
  /**
   * Cards bob gently, as if held in a hand.
   */
  floating?: boolean;
  /**
   * Degrees between neighboring cards.
   */
  spread?: number;
}

/**
 * A hand of cards fanned out, for illustrations and the cards of a hand.
 */
export function CardFan({
  cards,
  cardWidth = 72,
  spread = 9,
  floating = false,
  dealt = false,
  sx,
  ...props
}: CardFanProps): ReactNode {
  const count = cards.length;
  const overlap = cardWidth * (count > 8 ? 0.72 : 0.55);
  const width = cardWidth + overlap * Math.max(0, count - 1);

  return (
    <Box
      aria-hidden="true"
      sx={[
        { position: 'relative', width, height: cardWidth * 1.75, mx: 'auto', maxWidth: '100%' },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      {cards.map((card, index) => {
        const offset = index - (count - 1) / 2;

        return (
          <Box
            // Cards are positional; their order never changes.
            // eslint-disable-next-line @eslint-react/no-array-index-key
            key={index}
            sx={{
              position: 'absolute',
              left: `calc(50% - ${cardWidth / 2}px + ${offset * overlap}px)`,
              bottom: 0,
              rotate: `${offset * spread}deg`,
              transformOrigin: '50% 140%',
              animation: [
                dealt ? `${dealIn} 420ms ${index * 70}ms cubic-bezier(.2,.8,.25,1) both` : null,
                floating
                  ? `${float} ${3.2 + (index % 3) * 0.4}s ${index * 0.25}s ease-in-out infinite`
                  : null,
              ]
                .filter(Boolean)
                .join(', '),
            }}
          >
            <PlayingCard width={cardWidth} {...card} />
          </Box>
        );
      })}
    </Box>
  );
}
