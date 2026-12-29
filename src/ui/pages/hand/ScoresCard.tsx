import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type HandResult } from '~/domain/handStats';

import { StatsCard } from '../../components/stats/StatsCard';
import { formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';

/**
 * What each player won or lost in the hand, from the highest score, as bars to
 * each side of zero.
 */
export function ScoresCard({ results }: { results: readonly HandResult[] }): ReactNode {
  const scores = results.map(({ score }) => score);
  const lowest = Math.min(0, ...scores);
  const highest = Math.max(0, ...scores);
  const range = highest - lowest || 1;
  const zero = (-lowest / range) * 100;
  // Sorting keeps the seat order of whoever scored the same.
  const sorted = [...results].sort((first, second) => second.score - first.score);

  return (
    <StatsCard title={t('hand.scores.title')}>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {sorted.map(({ outcome, player, score }) => (
          <Stack
            key={player.id}
            component="li"
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'center' }}
          >
            <Typography
              variant="body2"
              noWrap
              title={player.name}
              sx={{ width: 96, flexShrink: 0 }}
            >
              {player.name}
            </Typography>
            <Box aria-hidden sx={{ position: 'relative', flex: 1, height: 30 }}>
              <Box
                sx={{
                  position: 'absolute',
                  insetBlock: 0,
                  left: `${zero}%`,
                  borderLeft: 1,
                  borderColor: 'text.secondary',
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  top: 8,
                  height: 14,
                  left: `${score < 0 ? zero - (-score / range) * 100 : zero}%`,
                  width: `${(Math.abs(score) / range) * 100}%`,
                  borderRadius: score < 0 ? '4px 0 0 4px' : '0 4px 4px 0',
                  bgcolor: `outcome.${outcome}`,
                }}
              />
            </Box>
            <Typography
              variant="body2"
              sx={{
                width: 44,
                flexShrink: 0,
                textAlign: 'right',
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatScore(score)}
            </Typography>
          </Stack>
        ))}
      </Box>
    </StatsCard>
  );
}
