import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { type ReactNode, useId } from 'react';
import { Link as RouterLink } from 'react-router';

import { t } from '../../i18n/t';

/**
 * Takes the place of a match the user has open somewhere else, with the choice
 * of using it here or leaving
 * (docs/decisions.md#d46-a-user-takes-part-in-a-match-from-one-place-at-a-time).
 * There is no way around the choice, so it can't be dismissed.
 */
export function OtherInstanceDialog({
  onUseHere,
  pending,
}: {
  onUseHere: () => void;
  pending: boolean;
}): ReactNode {
  const titleId = useId();
  const bodyId = useId();

  return (
    <Dialog open aria-labelledby={titleId} aria-describedby={bodyId} maxWidth="xs" fullWidth>
      <DialogTitle id={titleId}>{t('instance.title')}</DialogTitle>
      <DialogContent>
        <DialogContentText id={bodyId}>{t('instance.body')}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button component={RouterLink} to="/">
          {t('app.backHome')}
        </Button>
        <Button variant="contained" loading={pending} onClick={onUseHere}>
          {t('instance.useHere')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
