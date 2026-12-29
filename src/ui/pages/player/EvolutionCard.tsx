import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type PlayerStats } from '~/domain/playerStats';

import { StatsCard } from '../../components/stats/StatsCard';
import { formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';
import { scoreTicks } from './scoreTicks';

const PLOT_HEIGHT = 180;
const MAX_LABELS = 6;

/**
 * The player's running total, from their starting score to the last hand they
 * played. The page's table has the same values.
 */
export function EvolutionCard({
  startingScore,
  stats,
}: {
  startingScore: number;
  stats: PlayerStats;
}): ReactNode {
  const points = [
    { label: t('player.evolution.start'), tooltip: '', total: startingScore },
    ...stats.hands.map(({ hand, score, totalScore }) => ({
      label: String(hand.index + 1),
      tooltip: t('player.evolution.point', {
        number: hand.index + 1,
        score: formatScore(score),
        total: formatScore(totalScore),
      }),
      total: totalScore,
    })),
  ];
  const ticks = scoreTicks(points.map(({ total }) => total));
  const bottom = ticks[0] ?? 0;
  const top = ticks.at(-1) ?? 0;
  const last = points.length - 1;
  // Both in percentages of the plot, so the chart stretches without measuring.
  const x = (index: number): number => (index / last) * 100;
  const y = (score: number): number => ((top - score) / (top - bottom)) * 100;
  const labelEvery = Math.ceil(last / MAX_LABELS);
  // Counted from the last hand, which is always named; the start takes the room
  // of the hands right after it.
  const hasLabel = (index: number): boolean =>
    index === 0 || ((last - index) % labelEvery === 0 && (last < 4 || index / last > 0.12));

  return (
    <StatsCard title={t('player.evolution.title')}>
      <Box
        role="img"
        aria-label={t('player.evolution.summary', {
          start: formatScore(startingScore),
          end: formatScore(stats.totalScore),
          number: points[last]?.label ?? '',
        })}
        sx={{ pl: 5.5, pr: 1.5, pt: 1, pb: 3 }}
      >
        <Box sx={{ position: 'relative', height: PLOT_HEIGHT }}>
          {ticks.map((tick) => (
            <Box
              key={tick}
              sx={{
                position: 'absolute',
                insetInline: 0,
                top: `${y(tick)}%`,
                borderTop: 1,
                borderColor: tick === 0 ? 'text.secondary' : 'divider',
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  position: 'absolute',
                  right: '100%',
                  mr: 1,
                  transform: 'translateY(-50%)',
                  color: 'text.secondary',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatScore(tick)}
              </Typography>
            </Box>
          ))}
          <Box
            component="svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              overflow: 'visible',
              color: 'primary.main',
            }}
          >
            <polyline
              points={points.map(({ total }, index) => `${x(index)},${y(total)}`).join(' ')}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </Box>
          {points.map(({ label, tooltip, total }, index) => (
            <Tooltip key={label} title={tooltip} enterTouchDelay={0} placement="top">
              {/* As tall as the plot, so the hand is easy to point at. */}
              <Box
                sx={{
                  'position': 'absolute',
                  'insetBlock': 0,
                  'left': `${x(index)}%`,
                  'width': `${100 / last}%`,
                  'maxWidth': 48,
                  'transform': 'translateX(-50%)',
                  '&:hover > .dot': { scale: '1.4' },
                }}
              >
                <Box
                  className="dot"
                  sx={{
                    position: 'absolute',
                    top: `${y(total)}%`,
                    left: '50%',
                    width: 10,
                    height: 10,
                    translate: '-50% -50%',
                    borderRadius: '50%',
                    bgcolor: 'primary.main',
                    // A long match keeps only the line and its end.
                    opacity: last <= 20 || index === last ? 1 : 0,
                  }}
                />
              </Box>
            </Tooltip>
          ))}
          {points.map(
            ({ label }, index) =>
              hasLabel(index) && (
                <Typography
                  key={label}
                  variant="caption"
                  sx={{
                    position: 'absolute',
                    top: '100%',
                    left: `${x(index)}%`,
                    mt: 0.75,
                    transform: 'translateX(-50%)',
                    color: 'text.secondary',
                  }}
                >
                  {label}
                </Typography>
              ),
          )}
        </Box>
      </Box>
    </StatsCard>
  );
}
