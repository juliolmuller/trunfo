import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import { keyframes } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type ScoreboardRow } from '~/domain/scoreboard';

import { PlayingCard } from '../../../cards/PlayingCard';
import { formatScore } from '../../../i18n/format';
import { t } from '../../../i18n/t';
import { suitForSeat } from '../../../theme/theme';
import { type MatchView } from '../types';

const rise = keyframes`
  from { opacity: 0; transform: translateY(24px); }
`;

const PODIUM_HEIGHTS = { 1: 96, 2: 68, 3: 48 } as const;

function Step({ row, place }: { place: 1 | 2 | 3; row: ScoreboardRow }): ReactNode {
  return (
    <Stack
      spacing={1}
      sx={{
        alignItems: 'center',
        flex: 1,
        minWidth: 0,
        animation: `${rise} 600ms ${(3 - place) * 180}ms both ease-out`,
      }}
    >
      <PlayingCard
        width={place === 1 ? 72 : 56}
        value={row.player.seat}
        suit={suitForSeat(row.player.seat)}
        sx={{ rotate: place === 1 ? '0deg' : place === 2 ? '-6deg' : '6deg' }}
      />
      <Typography
        sx={{
          fontWeight: 700,
          maxWidth: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {row.player.name}
      </Typography>
      <Box
        sx={{
          width: '100%',
          height: PODIUM_HEIGHTS[place],
          borderRadius: '12px 12px 0 0',
          bgcolor: place === 1 ? 'secondary.main' : 'felt.main',
          color: place === 1 ? 'secondary.contrastText' : 'felt.contrastText',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Typography
          variant="numeral"
          sx={{ fontSize: place === 1 ? '2rem' : '1.5rem' }}
          aria-label={t('scoreboard.rankLabel', { rank: row.rank })}
        >
          {row.rank}º
        </Typography>
      </Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {t('scoreboard.points', { score: formatScore(row.totalScore) })}
      </Typography>
    </Stack>
  );
}

/**
 * The end of the match: the winner and a podium.
 */
export function ClosedPanel({ view }: { view: MatchView }): ReactNode {
  const rows = view.rows.filter((row) => row.handsPlayed > 0 || row.player.active);
  const [first, second, third] = rows;
  const tied = rows.filter((row) => row.rank === 1).length > 1;

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
          <Stack spacing={0.5}>
            <Typography variant="h2" component="h2">
              {t('closed.title')}
            </Typography>
            {first && (
              <Typography sx={{ color: 'text.secondary' }}>
                {tied
                  ? t('closed.tie', { score: formatScore(first.totalScore) })
                  : t('closed.winner', {
                      name: first.player.name,
                      score: formatScore(first.totalScore),
                    })}
              </Typography>
            )}
          </Stack>
          {first && (
            <Stack
              direction="row"
              spacing={1.5}
              aria-label={t('closed.podium')}
              sx={{ alignItems: 'flex-end', width: '100%', maxWidth: 420 }}
            >
              {second ? <Step row={second} place={2} /> : <Box sx={{ flex: 1 }} />}
              <Step row={first} place={1} />
              {third ? <Step row={third} place={3} /> : <Box sx={{ flex: 1 }} />}
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
