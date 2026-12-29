import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type BidOutcome } from '~/domain/playerStats';
import { type MatchSettings } from '~/domain/types';

import { formatPercent, formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';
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
 * How many bids were hit, of one player or of a whole table. A hit zero bid
 * counts as a hit, and is shown apart because it may score nothing.
 */
export function OutcomesCard({
  children,
  formatCount,
  hitRate,
  labels,
  outcomes,
  settings,
}: {
  /**
   * What goes below the counts, such as a comparison.
   */
  children?: ReactNode;
  /**
   * What is counted, in words: `4 partidas`.
   */
  formatCount: (count: number) => string;
  hitRate: null | number;
  labels: Record<BidOutcome, string>;
  outcomes: Record<BidOutcome, number>;
  settings: MatchSettings;
}): ReactNode {
  // Rounded once, so the two rates always add up to 100%.
  const rounded = Math.round((hitRate ?? 0) * 100) / 100;
  const zeroHitHint = settings.zeroBidScores
    ? t('outcomes.zeroHit.points', { score: formatScore(settings.zeroBidPoints) })
    : t('outcomes.zeroHit.noPoints');

  return (
    <StatsCard title={t('outcomes.title')}>
      <Stack component="dl" direction="row" spacing={2} sx={{ m: 0 }}>
        <Rate label={t('outcomes.hitRate')} value={formatPercent(rounded)} />
        <Rate label={t('outcomes.missRate')} value={formatPercent(1 - rounded)} />
      </Stack>
      <Stack
        direction="row"
        spacing="2px"
        aria-hidden
        sx={{ height: 12, borderRadius: 999, overflow: 'hidden', my: 2 }}
      >
        {OUTCOMES.filter((outcome) => outcomes[outcome] > 0).map((outcome) => (
          <Box key={outcome} sx={{ flex: outcomes[outcome], bgcolor: `outcome.${outcome}` }} />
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
              <Typography variant="body2">{labels[outcome]}</Typography>
              {outcome === 'zeroHit' && (
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                  {zeroHitHint}
                </Typography>
              )}
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {formatCount(outcomes[outcome])}
            </Typography>
          </Stack>
        ))}
      </Stack>
      {children}
    </StatsCard>
  );
}
