import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { type ReactNode, useId, useState } from 'react';

import { setTrumpColor } from '~/data/matches';
import { type Hand } from '~/domain/types';

import { LiveAnnouncer } from '../../../components/LiveAnnouncer';
import { TrumpColorLabel } from '../../../components/TrumpColorLabel';
import { TrumpColorPicker } from '../../../components/TrumpColorPicker';
import { useAction } from '../../../components/useAction';
import { useDialog } from '../../../components/useDialog';
import { t } from '../../../i18n/t';
import { type MatchView } from '../types';

function TrumpColorDialog({
  view,
  hand,
  onClose,
  closer,
}: {
  /**
   * Closes this opening of the dialog, once a save started now succeeds.
   */
  closer: () => () => void;
  hand: Hand;
  onClose: () => void;
  view: MatchView;
}): ReactNode {
  const { pending, run } = useAction();
  const [color, setColor] = useState(hand.trumpColor);
  const titleId = useId();

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{t('trumpColor.title')}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{t('trumpColor.hint')}</DialogContentText>
        <TrumpColorPicker
          labelledBy={titleId}
          disabled={pending}
          value={color}
          onChange={setColor}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={pending}
          onClick={() => {
            const closeThis = closer();

            run(() => setTrumpColor(view.match.id, hand.id, color)).then((ok) => ok && closeThis());
          }}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * The trump color of the hand in progress. The owner sets or changes it here;
 * everyone else only sees it, once there is one.
 */
export function HandTrumpColor({ view, hand }: { hand: Hand; view: MatchView }): ReactNode {
  const dialogs = useDialog<'edit'>();
  const name = hand.trumpColor && t(`trumpColor.${hand.trumpColor}`);
  const label = hand.trumpColor && <TrumpColorLabel color={hand.trumpColor} />;

  return (
    <Box sx={{ pt: label || view.canManage ? 0.5 : 0 }}>
      <LiveAnnouncer message={name ? t('trumpColor.current', { color: name }) : ''} />
      {view.canManage ? (
        <Button
          variant="outlined"
          color="inherit"
          startIcon={label ? undefined : <PaletteOutlined />}
          aria-label={name ? t('trumpColor.change', { color: name }) : undefined}
          onClick={() => dialogs.open('edit')}
          sx={{ borderColor: 'divider', px: 1.5 }}
        >
          {label ?? t('trumpColor.set')}
        </Button>
      ) : (
        label
      )}
      {view.canManage && dialogs.dialog === 'edit' && (
        <TrumpColorDialog view={view} hand={hand} onClose={dialogs.close} closer={dialogs.closer} />
      )}
    </Box>
  );
}
