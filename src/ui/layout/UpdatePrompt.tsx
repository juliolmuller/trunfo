import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import { type ReactNode } from 'react';

import { t } from '../i18n/t';
import { BOTTOM_INSET } from './bottomBar';
import { FIXED_LAYERS } from './fixedLayers';

interface UpdatePromptProps {
  onLater: () => void;
  onReload: () => void;
  open: boolean;
}

/**
 * Tells the player a new version is ready and lets them reload when it suits
 * them.
 */
export function UpdatePrompt({ open, onLater, onReload }: UpdatePromptProps): ReactNode {
  return (
    <Snackbar
      open={open}
      message={t('app.update.available')}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      sx={{
        bottom: { xs: `calc(16px + ${BOTTOM_INSET})` },
        viewTransitionName: FIXED_LAYERS.updatePrompt,
      }}
      action={
        <>
          <Button color="inherit" size="small" onClick={onLater}>
            {t('app.update.later')}
          </Button>
          <Button color="secondary" size="small" variant="contained" onClick={onReload}>
            {t('app.update.reload')}
          </Button>
        </>
      }
    />
  );
}
