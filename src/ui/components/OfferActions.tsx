import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { type ReactNode } from 'react';

import { acceptOwnershipOffer, declineOwnershipOffer, OfferGoneError } from '~/data/matches';
import { type OwnershipOffer } from '~/domain/types';

import { t } from '../i18n/t';
import { useAction } from './useAction';

function offerError(error: unknown): string {
  return error instanceof OfferGoneError ? t('offer.gone') : t('match.actionError');
}

/**
 * Accept or decline the ownership offer of a match, for the user it is offered
 * to. Both act only on the offer shown: a newer one needs a new look.
 */
export function OfferActions({
  matchId,
  offer,
  userId,
}: {
  matchId: string;
  /**
   * The offer shown, which the answer is bound to.
   */
  offer: OwnershipOffer;
  userId: string;
}): ReactNode {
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
          accept.run(() => acceptOwnershipOffer(matchId, userId, offer), {
            success: t('offer.accepted'),
            error: offerError,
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
          decline.run(() => declineOwnershipOffer(matchId, userId, offer), {
            success: t('offer.declined'),
            error: offerError,
          })
        }
      >
        {t('offer.decline')}
      </Button>
    </Stack>
  );
}
