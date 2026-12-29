import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { StatsCard } from '../../components/stats/StatsCard';
import { formatNumber } from '../../i18n/format';
import { t, tp } from '../../i18n/t';

function balance(difference: number): string {
  if (difference === 0) {
    return t('hand.bids.equal');
  }

  return difference > 0
    ? tp('hand.bids.over', difference)
    : tp('hand.bids.under', Math.abs(difference));
}

/**
 * How many tricks the table asked for, next to how many there were: the further
 * apart, the more bids had to be missed.
 */
export function TableBidsCard({ bidSum, tricks }: { bidSum: number; tricks: number }): ReactNode {
  const most = Math.max(bidSum, tricks, 1);
  const bars = [
    { color: 'primary.main', label: t('hand.bids.sum'), value: bidSum },
    { color: 'text.secondary', label: t('hand.bids.tricks'), value: tricks },
  ];

  return (
    <StatsCard title={t('hand.bids.title')}>
      <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {bars.map(({ color, label, value }) => (
          <li key={label}>
            <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2">{label}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {formatNumber(value)}
              </Typography>
            </Stack>
            <Box
              aria-hidden
              sx={{
                width: `${(value / most) * 100}%`,
                height: 14,
                borderRadius: '0 4px 4px 0',
                bgcolor: color,
              }}
            />
          </li>
        ))}
      </Stack>
      <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
        {balance(bidSum - tricks)}
      </Typography>
    </StatsCard>
  );
}
