import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type PlayerHand } from '~/domain/playerStats';
import { closedHands } from '~/domain/scoreboard';
import { type Hand, type MatchPlayer } from '~/domain/types';

import { visuallyHidden } from '../../components/LiveAnnouncer';
import { ScoreValue } from '../../components/ScoreValue';
import { t, tp } from '../../i18n/t';
import { StatsCard } from './StatsCard';

function OutcomeIcon({ played }: { played: PlayerHand }): ReactNode {
  const Icon = played.outcome === 'missed' ? CancelOutlined : CheckCircleOutlined;
  const label =
    played.outcome === 'missed'
      ? t('scoring.missed', { diff: Math.abs(played.bid - played.tricksWon) })
      : t('scoring.hit');

  return (
    <Icon
      titleAccess={label}
      sx={{ fontSize: 18, verticalAlign: 'text-bottom', color: `outcome.${played.outcome}` }}
    />
  );
}

/**
 * What the player bid, won and scored in each closed hand, newest first, down
 * to the score they started with, so the total can be checked.
 */
export function BreakdownCard({
  hands,
  played,
  player,
}: {
  hands: readonly Hand[];
  played: readonly PlayerHand[];
  player: MatchPlayer;
}): ReactNode {
  const playedById = new Map(played.map((item) => [item.hand.id, item]));

  return (
    <StatsCard title={t('player.breakdown.title')}>
      <Box
        component="table"
        sx={{
          'width': '100%',
          'borderCollapse': 'collapse',
          'fontVariantNumeric': 'tabular-nums',
          '& th, & td': { textAlign: 'right', pl: 1 },
          '& th:first-of-type': { textAlign: 'left', pl: 0 },
          '& thead th': {
            typography: 'caption',
            color: 'text.secondary',
            fontWeight: 600,
            pb: 1,
          },
          '& tbody tr': { height: 48, borderTop: 1, borderColor: 'divider' },
        }}
      >
        <Box component="caption" sx={visuallyHidden}>
          {t('player.breakdown.caption', { name: player.name })}
        </Box>
        <thead>
          <tr>
            <th scope="col">{t('player.breakdown.hand')}</th>
            <th scope="col">{t('history.bid')}</th>
            <th scope="col">{t('history.tricksWon')}</th>
            <th scope="col">{t('history.score')}</th>
            <th scope="col">{t('player.breakdown.total')}</th>
          </tr>
        </thead>
        <tbody>
          {closedHands(hands)
            .reverse()
            .map((hand) => {
              const item = playedById.get(hand.id);

              return (
                <tr key={hand.id}>
                  <th scope="row">
                    <Typography component="span" sx={{ fontWeight: 600 }}>
                      {hand.index + 1}
                    </Typography>
                    <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>
                      {` · ${tp('match.cardsPerHand', hand.cardsPerHand)}`}
                    </Typography>
                  </th>
                  {item ? (
                    <>
                      <td>{item.bid}</td>
                      <Box component="td" sx={{ whiteSpace: 'nowrap' }}>
                        <OutcomeIcon played={item} /> {item.tricksWon}
                      </Box>
                      <td>
                        <ScoreValue value={item.score} />
                      </td>
                      <td>
                        <ScoreValue value={item.totalScore} colored={false} />
                      </td>
                    </>
                  ) : (
                    <Box component="td" colSpan={4} sx={{ color: 'text.secondary' }}>
                      {t('history.notDealt')}
                    </Box>
                  )}
                </tr>
              );
            })}
          {(player.lateJoiner || player.startingScore !== 0) && (
            <tr>
              <Box component="th" scope="row" colSpan={4} sx={{ fontWeight: 500 }}>
                {t('player.breakdown.start')}
              </Box>
              <td>
                <ScoreValue value={player.startingScore} colored={false} />
              </td>
            </tr>
          )}
        </tbody>
      </Box>
    </StatsCard>
  );
}
