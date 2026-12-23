import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { NumberPicker } from '../../../components/NumberPicker';
import { type useAction } from '../../../components/useAction';
import { t } from '../../../i18n/t';
import { useEnterHint } from '../../../keyboard/KeyCap';
import { NumberKeysHint, TypedNumber } from '../../../keyboard/NumberKeysHint';
import { useNumberKeys } from '../../../keyboard/useNumberKeys';

export type RecordAction = ReturnType<typeof useAction>;

export interface RecordDialogProps {
  /**
   * Runs the save. It belongs to the panel, which also runs the row menus'
   * writes with it, so a write still on its way holds the next one even after
   * this dialog was closed and opened again.
   */
  action: RecordAction;
  allowed?: readonly number[];
  initial: null | number;
  max: number;
  onClose: () => void;
  onSave: (value: number) => Promise<void>;
  title: string;
}

/**
 * The owner records a bid or a result on behalf of a player. Closes once saved,
 * unless it was closed before that.
 */
export function RecordDialog({
  action: { pending, run },
  title,
  max,
  initial,
  allowed,
  onSave,
  onClose,
}: RecordDialogProps): ReactNode {
  const [value, setValue] = useState<null | number>(initial);
  const openRef = useRef(true);

  useEffect(() => {
    openRef.current = true;

    return () => {
      openRef.current = false;
    };
  }, []);

  const save = (): void => {
    if (value !== null && !pending) {
      run(() => onSave(value)).then((ok) => ok && openRef.current && onClose());
    }
  };
  const keys = useNumberKeys({
    onChange: setValue,
    onConfirm: save,
    range: { allowed, max, min: 0 },
    saving: pending,
    value,
  });
  const enterHint = useEnterHint(keys.canConfirm);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <TypedNumber keys={keys} />
        </Stack>
        <NumberPicker label={title} keys={keys} />
        <NumberKeysHint keys={keys} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          disabled={!keys.canConfirm}
          loading={pending}
          onClick={save}
          {...enterHint}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
