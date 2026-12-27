import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { type ReactNode, useId } from 'react';

import { t } from '../i18n/t';
import { ignoreHeldEnter } from '../keyboard/ignoreHeldEnter';

export interface ConfirmDialogProps {
  body: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
  pending?: boolean;
  title: string;
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  destructive = false,
  pending = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps): ReactNode {
  const titleId = useId();

  // The dialog can be dismissed while the action runs: a write can wait long on
  // a dropped connection. Callers close it on success only if it is still the
  // same opening of the dialog (see `useDialog`).
  return (
    <Dialog
      open={open}
      onClose={onClose}
      onKeyDown={ignoreHeldEnter}
      aria-labelledby={titleId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText component="div">{body}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {/* Enter right after opening must not run something that can't be undone. */}
        <Button autoFocus={destructive} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button
          autoFocus={!destructive}
          variant="contained"
          color={destructive ? 'error' : 'primary'}
          onClick={onConfirm}
          loading={pending}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
