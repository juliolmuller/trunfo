import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { type ReactNode, useState } from 'react';

import { NumberPicker } from '../../../components/NumberPicker';
import { t } from '../../../i18n/t';

export interface RecordDialogProps {
  allowed?: readonly number[];
  initial: null | number;
  max: number;
  onClose: () => void;
  onSave: (value: number) => void;
  pending: boolean;
  title: string;
}

/**
 * The owner records a bid or a result on behalf of a player.
 */
export function RecordDialog({
  title,
  max,
  initial,
  allowed,
  pending,
  onSave,
  onClose,
}: RecordDialogProps): ReactNode {
  const [value, setValue] = useState<null | number>(initial);
  // A value picked before the allowed ones changed can't be saved.
  const valid = value !== null && (!allowed || allowed.includes(value));

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <NumberPicker label={title} max={max} value={value} onChange={setValue} allowed={allowed} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          disabled={!valid}
          loading={pending}
          onClick={() => valid && onSave(value)}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
