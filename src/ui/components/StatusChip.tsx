import Chip, { type ChipProps } from '@mui/material/Chip';
import { type ReactNode } from 'react';

import { type MatchStatus, MatchStatus as Status } from '~/domain/types';

import { t } from '../i18n/t';

const colors: Record<MatchStatus, ChipProps['color']> = {
  [Status.PLAYERS_JOINING]: 'secondary',
  [Status.AWAITING]: 'default',
  [Status.BIDDING]: 'primary',
  [Status.PLAYING]: 'primary',
  [Status.SCORING]: 'primary',
  [Status.CLOSED]: 'default',
};

export function StatusChip({
  status,
  size = 'small',
}: {
  size?: ChipProps['size'];
  status: MatchStatus;
}): ReactNode {
  return (
    <Chip
      label={t(`status.${status}`)}
      color={colors[status]}
      variant={status === Status.CLOSED || status === Status.AWAITING ? 'outlined' : 'filled'}
      size={size}
    />
  );
}
