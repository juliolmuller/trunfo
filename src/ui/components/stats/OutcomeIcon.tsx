import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import { type ReactNode } from 'react';

import { type BidOutcome } from '~/domain/playerStats';

import { t } from '../../i18n/t';

/**
 * Whether a bid was hit, with by how much it was missed as its name.
 */
export function OutcomeIcon({
  played,
}: {
  played: { bid: number; outcome: BidOutcome; tricksWon: number };
}): ReactNode {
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
