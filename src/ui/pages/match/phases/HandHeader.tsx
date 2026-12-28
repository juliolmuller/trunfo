import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type Hand } from '~/domain/types';

import { CardFan } from '../../../cards/CardFan';
import { t, tp } from '../../../i18n/t';
import { type MatchView } from '../types';
import { HandTrumpColor } from './HandTrumpColor';

const MAX_FAN = 10;

/**
 * "Partida 3 · 3 cartas", with the hand's cards dealt face down, or whatever
 * the phase shows in their place, and the hand's trump color.
 */
export function HandHeader({
  aside,
  hand,
  title,
  view,
}: {
  aside?: ReactNode;
  hand: Hand;
  title: string;
  view: MatchView;
}): ReactNode {
  const shown = Math.min(hand.cardsPerHand, MAX_FAN);

  return (
    <Stack
      direction="row"
      spacing={2}
      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Stack spacing={0.5}>
        <Typography variant="overline" sx={{ color: 'secondary.main', lineHeight: 1.2 }}>
          {t('match.handLabel', { number: hand.index + 1 })} ·{' '}
          {tp('match.cardsPerHand', hand.cardsPerHand)}
        </Typography>
        <Typography variant="h3" component="h2">
          {title}
        </Typography>
        <HandTrumpColor key={hand.id} view={view} hand={hand} />
      </Stack>
      {aside ?? (
        <CardFan
          key={hand.id}
          cards={Array.from({ length: shown }, () => ({ faceDown: true }))}
          cardWidth={30}
          spread={Math.max(3, 14 - shown)}
          dealt
          sx={{ mx: 0, flexShrink: 0 }}
        />
      )}
    </Stack>
  );
}
