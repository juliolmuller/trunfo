import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type HandResult } from '~/domain/handStats';
import { type Hand } from '~/domain/types';

import { visuallyHidden } from '../../components/LiveAnnouncer';
import { ScoreValue } from '../../components/ScoreValue';
import { StatsCard } from '../../components/stats/StatsCard';
import { PLAYER_CELL, STATS_TABLE } from '../../components/stats/statsTable';
import { t, tp } from '../../i18n/t';
import { LinkedPlayerBadge } from '../match/PlayerLink';

/**
 * How many places a player went up or down with the hand.
 */
function RankChange({ result }: { result: HandResult }): ReactNode {
  if (result.previousRank === null) {
    return (
      <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>
        {t('hand.standings.new')}
      </Typography>
    );
  }

  const places = result.previousRank - result.rank;

  if (places === 0) {
    return (
      <Box component="span" sx={{ color: 'text.secondary' }}>
        <span aria-hidden>–</span>
        <Box component="span" sx={visuallyHidden}>
          {t('hand.standings.same')}
        </Box>
      </Box>
    );
  }

  const Icon = places > 0 ? ArrowUpward : ArrowDownward;
  const label =
    places > 0 ? tp('hand.standings.up', places) : tp('hand.standings.down', Math.abs(places));

  return (
    <Box
      component="span"
      sx={{ color: places > 0 ? 'success.main' : 'error.main', whiteSpace: 'nowrap' }}
    >
      <Icon aria-hidden sx={{ fontSize: 16, verticalAlign: 'text-bottom' }} />
      <Box component="span" aria-hidden sx={{ fontWeight: 600 }}>
        {Math.abs(places)}
      </Box>
      <Box component="span" sx={visuallyHidden}>
        {label}
      </Box>
    </Box>
  );
}

/**
 * The scoreboard as the hand left it, among who played it, and the places it
 * made each of them gain or lose.
 */
export function StandingsCard({
  hand,
  results,
}: {
  hand: Hand;
  results: readonly HandResult[];
}): ReactNode {
  // In the first hand nobody had a place to leave.
  const hasChanges = results.some(({ previousRank }) => previousRank !== null);
  // Sorting keeps the seat order of whoever shares a place.
  const sorted = [...results].sort((first, second) => first.rank - second.rank);

  return (
    <StatsCard title={t('hand.standings.title')}>
      <Box component="table" sx={STATS_TABLE}>
        <Box component="caption" sx={visuallyHidden}>
          {t('hand.standings.caption', { number: hand.index + 1 })}
        </Box>
        <thead>
          <tr>
            <th scope="col">{t('hand.standings.rank')}</th>
            <Box component="th" scope="col" sx={{ textAlign: 'left !important' }}>
              {t('scoreboard.player')}
            </Box>
            {hasChanges && <th scope="col">{t('hand.standings.change')}</th>}
            <th scope="col">{t('player.breakdown.total')}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((result) => (
            <tr key={result.player.id}>
              <Box component="td" sx={{ textAlign: 'left !important', pl: '0 !important' }}>
                {`${result.rank}º`}
              </Box>
              <Box component="th" scope="row" sx={{ ...PLAYER_CELL, pl: '8px !important' }}>
                <LinkedPlayerBadge player={result.player} size="small" />
              </Box>
              {hasChanges && (
                <td>
                  <RankChange result={result} />
                </td>
              )}
              <td>
                <ScoreValue value={result.totalScore} colored={false} />
              </td>
            </tr>
          ))}
        </tbody>
      </Box>
    </StatsCard>
  );
}
