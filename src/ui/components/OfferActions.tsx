import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { type ReactNode } from 'react';

import { acceptOwnershipOffer, declineOwnershipOffer, OfferGoneError } from '~/data/matches';

import { t } from '../i18n/t';
import { useAction } from './useAction';

/**
 * Accept or decline the ownership offer of a match, for the user it is offered
 * to.
 */
export function OfferActions({ matchId, userId }: { matchId: string; userId: string }): ReactNode {
  const accept = useAction();
  const decline = useAction();
  const busy = accept.pending || decline.pending;

  return (
    <Stack direction="row" spacing={1}>
      <Button
        size="small"
        variant="contained"
        loading={accept.pending}
        disabled={busy}
        onClick={() =>
          accept.run(() => acceptOwnershipOffer(matchId, userId), {
            success: t('offer.accepted'),
            error: (error) =>
              error instanceof OfferGoneError ? t('offer.gone') : t('match.actionError'),
          })
        }
      >
        {t('offer.accept')}
      </Button>
      <Button
        size="small"
        loading={decline.pending}
        disabled={busy}
        onClick={() =>
          decline.run(() => declineOwnershipOffer(matchId, userId), {
            success: t('offer.declined'),
          })
        }
      >
        {t('offer.decline')}
      </Button>
    </Stack>
  );
}
