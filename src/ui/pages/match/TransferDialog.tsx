import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { type ReactNode, useMemo, useState } from 'react';

import { useMyMatches } from '~/data/hooks';
import { cancelOwnershipOffer, OfferGoneError, offerOwnership } from '~/data/matches';
import { ownershipCandidates } from '~/domain/ownership';

import { useAction } from '../../components/useAction';
import { t } from '../../i18n/t';
import { type OwnerDialogProps } from './types';

/**
 * Offers the match to a user who played in any of the owner's matches, or
 * withdraws the pending offer. The match stays the owner's until the user
 * accepts (docs/decisions.md#d15-ownership-passes-through-an-offer). The
 * players of this match are always candidates, even while or if the owner's
 * other matches fail to load.
 */
export function TransferDialog({ view, onClose, closer }: OwnerDialogProps): ReactNode {
  const offering = useAction();
  const canceling = useAction();
  const { matches, error } = useMyMatches(view.match.owner);
  const candidates = useMemo(
    () => ownershipCandidates([view.match, ...(error ? [] : (matches ?? []))], view.match.owner),
    [error, matches, view.match],
  );
  const busy = offering.pending || canceling.pending;
  const offer = view.match.offer;
  const [picked, setPicked] = useState('');
  const target = candidates.some((candidate) => candidate.userId === picked)
    ? picked
    : (candidates.find((candidate) => candidate.userId !== offer?.userId)?.userId ?? '');
  const chosen = candidates.find((candidate) => candidate.userId === target);
  const loading = matches === undefined && !error;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('owner.transfer.title')}</DialogTitle>
      <DialogContent>
        {offer && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              <Button
                color="inherit"
                size="small"
                loading={canceling.pending}
                disabled={busy || !offer.madeAt}
                onClick={() =>
                  canceling.run(() => cancelOwnershipOffer(view.match.id, offer), {
                    success: t('owner.transfer.canceled'),
                    error: (error) =>
                      error instanceof OfferGoneError
                        ? t('owner.transfer.gone')
                        : t('match.actionError'),
                  })
                }
              >
                {t('owner.transfer.cancel')}
              </Button>
            }
          >
            {t('owner.transfer.pending', { name: offer.name })}
          </Alert>
        )}
        {error && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {t('owner.transfer.loadError')}
          </Alert>
        )}
        <DialogContentText sx={{ mb: 2 }}>
          {loading || candidates.length ? t('owner.transfer.body') : t('owner.transfer.empty')}
        </DialogContentText>
        {candidates.length > 0 && (
          <TextField
            select
            label={t('owner.transfer.label')}
            value={target}
            onChange={(event) => setPicked(event.target.value)}
          >
            {candidates.map((candidate) => (
              <MenuItem key={candidate.userId} value={candidate.userId}>
                {candidate.name}
              </MenuItem>
            ))}
          </TextField>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={offering.pending}
          disabled={busy || !chosen || chosen.userId === offer?.userId}
          onClick={() => {
            if (!chosen) {
              return;
            }

            const closeThis = closer();

            offering
              .run(() => offerOwnership(view.match.id, chosen), {
                success: t('owner.transfer.sent', { name: chosen.name }),
              })
              .then((ok) => ok && closeThis());
          }}
        >
          {t('owner.transfer.submit')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
