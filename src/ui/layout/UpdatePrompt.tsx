import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import { type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { t } from '../i18n/t';

/**
 * Tells the player a new version is ready and lets them reload when it suits
 * them.
 */
export function UpdatePrompt(): ReactNode {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <Snackbar
      open={needRefresh}
      message={t('app.update.available')}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      action={
        <>
          <Button color="inherit" size="small" onClick={() => setNeedRefresh(false)}>
            {t('app.update.later')}
          </Button>
          <Button
            color="secondary"
            size="small"
            variant="contained"
            onClick={() => updateServiceWorker(true)}
          >
            {t('app.update.reload')}
          </Button>
        </>
      }
    />
  );
}
