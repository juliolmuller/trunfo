import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import { type ReactNode, useId, useRef, useState } from 'react';

import { t } from '../../i18n/t';
import { useKeyboard, useKeyTarget } from '../../keyboard/KeyboardProvider';
import { ButtonKey, KeyCap } from '../../keyboard/KeyCap';
import { shortcutsFor } from './shortcuts';
import { useTableOrder } from './TableOrder';
import { type MatchView } from './types';

export interface ShortcutsButtonProps {
  /**
   * Whether the table is on the screen, and not another section on a phone.
   */
  tableShown: boolean;
  view: MatchView;
}

function ShortcutsDialog({
  onClose,
  tableShown,
  view,
}: ShortcutsButtonProps & { onClose: () => void }): ReactNode {
  const { enabled, setEnabled } = useKeyboard();
  const { reordering } = useTableOrder();
  const titleId = useId();
  const hintId = useId();

  return (
    <Dialog open onClose={onClose} aria-labelledby={titleId} fullWidth maxWidth="xs">
      <DialogTitle id={titleId}>{t('keyboard.title')}</DialogTitle>
      <DialogContent>
        <Box
          component="dl"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'auto 1fr',
            columnGap: 2,
            rowGap: 1.25,
            alignItems: 'center',
            mt: 0,
            mb: 3,
          }}
        >
          {shortcutsFor(view, { reordering, tableShown }).map(({ does, keys }) => (
            <Box key={does} sx={{ display: 'contents' }}>
              <Stack component="dt" direction="row" spacing={0.5}>
                {keys.map((key) => (
                  <KeyCap key={key}>{key}</KeyCap>
                ))}
              </Stack>
              <Box component="dd" sx={{ m: 0 }}>
                {t(does)}
              </Box>
            </Box>
          ))}
        </Box>
        <FormControl>
          <FormControlLabel
            control={
              <Switch
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                slotProps={{ input: { 'aria-describedby': hintId } }}
              />
            }
            label={t('keyboard.enable')}
          />
          <FormHelperText id={hintId} sx={{ mt: 0 }}>
            {t('keyboard.enableHint')}
          </FormHelperText>
        </FormControl>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Opens the list of keyboard shortcuts, also with `?`. The button shows only on
 * devices that get the keyboard hints, or while the shortcuts are off, when `?`
 * can't open the list to turn them back on.
 */
export function ShortcutsButton({
  gridArea,
  tableShown,
  view,
}: {
  /**
   * Where the button goes in the grid around it, at each breakpoint.
   */
  gridArea?: Record<string, string>;
} & ShortcutsButtonProps): ReactNode {
  const { available, enabled } = useKeyboard();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useKeyTarget(ref, 'page', (event) => {
    if (event.key !== '?') {
      return false;
    }

    setOpen(true);

    return true;
  });

  return (
    <Box ref={ref} sx={{ gridArea, display: available || !enabled ? undefined : 'none' }}>
      <Button
        variant="outlined"
        aria-haspopup="dialog"
        aria-keyshortcuts={enabled ? '?' : undefined}
        endIcon={enabled && <ButtonKey>?</ButtonKey>}
        onClick={() => setOpen(true)}
      >
        {t('keyboard.shortcuts')}
      </Button>
      {open && (
        <ShortcutsDialog tableShown={tableShown} view={view} onClose={() => setOpen(false)} />
      )}
    </Box>
  );
}
