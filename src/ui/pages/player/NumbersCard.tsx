import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type PlayerHand, type PlayerStats } from '~/domain/playerStats';

import { formatAverageScore, formatNumber, formatScore } from '../../i18n/format';
import { t, tp } from '../../i18n/t';
import { StatsCard } from './StatsCard';

interface Figure {
  hint?: string;
  label: string;
  value: string;
}

function handFigure(label: string, played: null | PlayerHand): Figure {
  return {
    label,
    value: played ? formatScore(played.score) : '–',
    hint: played ? t('match.handLabel', { number: played.hand.index + 1 }) : undefined,
  };
}

export function NumbersCard({ stats }: { stats: PlayerStats }): ReactNode {
  const figures: Figure[] = [
    { label: t('player.numbers.pointsWon'), value: formatScore(stats.pointsWon) },
    { label: t('player.numbers.pointsLost'), value: formatScore(stats.pointsLost) },
    handFigure(t('player.numbers.bestHand'), stats.bestHand),
    handFigure(t('player.numbers.worstHand'), stats.worstHand),
    {
      label: t('player.numbers.average'),
      value: stats.averageScore === null ? '–' : formatAverageScore(stats.averageScore),
    },
    {
      label: t('player.numbers.streak'),
      value: formatNumber(stats.longestStreak),
      hint: t('player.numbers.streak.current', { count: stats.currentStreak }),
    },
    { label: t('player.numbers.over'), value: tp('player.hands', stats.missedOver) },
    { label: t('player.numbers.under'), value: tp('player.hands', stats.missedUnder) },
  ];

  return (
    <StatsCard title={t('player.numbers.title')}>
      {/* The card can be half the page, so its own width says how many fit in a row. */}
      <Box sx={{ containerType: 'inline-size' }}>
        <Box
          component="dl"
          sx={{
            display: 'grid',
            gridTemplateColumns: { 'xs': 'repeat(2, 1fr)', '@480': 'repeat(4, 1fr)' },
            gap: 2,
            m: 0,
          }}
        >
          {figures.map(({ hint, label, value }) => (
            <div key={label}>
              <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                {label}
              </Typography>
              <Typography component="dd" sx={{ m: 0, fontSize: '1.2rem', fontWeight: 700 }}>
                {value}
              </Typography>
              {hint && (
                <Typography
                  component="dd"
                  variant="caption"
                  sx={{ m: 0, color: 'text.secondary', display: 'block' }}
                >
                  {hint}
                </Typography>
              )}
            </div>
          ))}
        </Box>
      </Box>
    </StatsCard>
  );
}
