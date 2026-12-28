import Box from '@mui/material/Box';
import { type ReactNode } from 'react';

import { type HandResult } from '~/domain/handStats';
import { type Hand } from '~/domain/types';

import { visuallyHidden } from '../../components/LiveAnnouncer';
import { ScoreValue } from '../../components/ScoreValue';
import { OutcomeIcon } from '../../components/stats/OutcomeIcon';
import { StatsCard } from '../../components/stats/StatsCard';
import { PLAYER_CELL, STATS_TABLE } from '../../components/stats/statsTable';
import { t } from '../../i18n/t';
import { LinkedPlayerBadge } from '../match/PlayerLink';

/**
 * What each player bid, won and scored in the hand, in the order of the table.
 */
export function ResultsCard({
  children,
  hand,
  results,
}: {
  /**
   * What goes below the table, such as the owner's correction.
   */
  children?: ReactNode;
  hand: Hand;
  results: readonly HandResult[];
}): ReactNode {
  return (
    <StatsCard title={t('hand.results.title')}>
      <Box component="table" sx={STATS_TABLE}>
        <Box component="caption" sx={visuallyHidden}>
          {t('hand.results.caption', { number: hand.index + 1 })}
        </Box>
        <thead>
          <tr>
            <th scope="col">{t('scoreboard.player')}</th>
            <th scope="col">{t('history.bid')}</th>
            <th scope="col">{t('history.tricksWon')}</th>
            <th scope="col">{t('history.score')}</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => (
            <tr key={result.player.id}>
              <Box component="th" scope="row" sx={PLAYER_CELL}>
                <LinkedPlayerBadge
                  caption={
                    result.player.id === hand.leadPlayer ? t('hand.results.lead') : undefined
                  }
                  player={result.player}
                  size="small"
                />
              </Box>
              <td>{result.bid}</td>
              <Box component="td" sx={{ whiteSpace: 'nowrap' }}>
                <OutcomeIcon played={result} /> {result.tricksWon}
              </Box>
              <td>
                <ScoreValue value={result.score} />
              </td>
            </tr>
          ))}
        </tbody>
      </Box>
      {children}
    </StatsCard>
  );
}
