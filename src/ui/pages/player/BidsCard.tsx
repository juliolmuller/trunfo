import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { type BidRecord } from '~/domain/playerStats';

import { StatsCard } from '../../components/stats/StatsCard';
import { t } from '../../i18n/t';

/**
 * Every bid the player placed: how many times, as the length of its bar, and
 * how many of them were hit. The text beside each bar says the same.
 */
export function BidsCard({ bids }: { bids: readonly BidRecord[] }): ReactNode {
  const most = Math.max(...bids.map(({ times }) => times));

  return (
    <StatsCard title={t('player.byBid.title')}>
      <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {bids.map(({ bid, hits, times }) => (
          <Stack
            key={bid}
            component="li"
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'center' }}
          >
            <Typography variant="body2" sx={{ width: 76, flexShrink: 0 }}>
              {t('player.byBid.bid', { bid })}
            </Typography>
            <Box aria-hidden sx={{ flex: 1 }}>
              <Stack
                direction="row"
                spacing="2px"
                sx={{
                  width: `${(times / most) * 100}%`,
                  height: 14,
                  borderRadius: '0 4px 4px 0',
                  overflow: 'hidden',
                }}
              >
                {hits > 0 && (
                  <Box
                    sx={{ flex: hits, bgcolor: bid === 0 ? 'outcome.zeroHit' : 'outcome.hit' }}
                  />
                )}
                {times > hits && <Box sx={{ flex: times - hits, bgcolor: 'outcome.missed' }} />}
              </Stack>
            </Box>
            <Typography
              variant="body2"
              sx={{ width: 56, flexShrink: 0, textAlign: 'right', fontWeight: 600 }}
            >
              {t('player.byBid.hits', { hits, times })}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </StatsCard>
  );
}
