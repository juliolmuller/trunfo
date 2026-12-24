import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type BidOutcome, type PlayerStats } from '~/domain/playerStats';
import { type MatchSettings } from '~/domain/types';

import { formatPercent, formatScore } from '../../i18n/format';
import { t, tp } from '../../i18n/t';
import { StatsCard } from './StatsCard';

const OUTCOMES: readonly BidOutcome[] = ['hit', 'zeroHit', 'missed'];

function Rate({ label, value }: { label: string; value: string }): ReactNode {
  return (
    <Box sx={{ flex: 1 }}>
      <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      <Typography
        component="dd"
        sx={{ m: 0, fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 }}
      >
        {value}
      </Typography>
    </Box>
  );
}

/**
 * How often the player hit their bids. A hit zero bid counts as a hit, and is
 * shown apart because it may score nothing.
 */
export function OutcomesCard({
  settings,
  stats,
}: {
  settings: MatchSettings;
  stats: PlayerStats;
}): ReactNode {
  // Rounded once, so the two rates always add up to 100%.
  const hitRate = Math.round((stats.hitRate ?? 0) * 100) / 100;
  const zeroHitHint = settings.zeroBidScores
    ? t('player.outcomes.zeroHit.points', { score: formatScore(settings.zeroBidPoints) })
    : t('player.outcomes.zeroHit.noPoints');

  return (
    <StatsCard title={t('player.outcomes.title')}>
      <Stack component="dl" direction="row" spacing={2} sx={{ m: 0 }}>
        <Rate label={t('player.outcomes.hitRate')} value={formatPercent(hitRate)} />
        <Rate label={t('player.outcomes.missRate')} value={formatPercent(1 - hitRate)} />
      </Stack>
      <Stack
        direction="row"
        spacing="2px"
        aria-hidden
        sx={{ height: 12, borderRadius: 999, overflow: 'hidden', my: 2 }}
      >
        {OUTCOMES.filter((outcome) => stats.outcomes[outcome] > 0).map((outcome) => (
          <Box
            key={outcome}
            sx={{ flex: stats.outcomes[outcome], bgcolor: `outcome.${outcome}` }}
          />
        ))}
      </Stack>
      <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {OUTCOMES.map((outcome) => (
          <Stack
            key={outcome}
            component="li"
            direction="row"
            spacing={1.25}
            sx={{ alignItems: 'baseline' }}
          >
            <Box
              sx={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                flexShrink: 0,
                bgcolor: `outcome.${outcome}`,
              }}
            />
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2">{t(`player.outcomes.${outcome}`)}</Typography>
              {outcome === 'zeroHit' && (
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                  {zeroHitHint}
                </Typography>
              )}
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {tp('player.hands', stats.outcomes[outcome])}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </StatsCard>
  );
}
