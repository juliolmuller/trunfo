import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useEffect, useState } from 'react';

import { useAuth } from '~/data/hooks';

import { useDevicePreference } from '../components/useDevicePreference';
import { t } from '../i18n/t';
import { BOTTOM_INSET } from './bottomBar';
import { FIXED_LAYERS } from './fixedLayers';
import { promptInstallation, useInstallMethod } from './installation';

/**
 * How long the offer stays away after a no: 30 days.
 */
const SNOOZE = 30 * 24 * 60 * 60 * 1000;

/**
 * Tall enough for a thumb, though the text is small.
 */
const BUTTON = { minHeight: 48 };

interface InstallPromptProps {
  /**
   * Something more important takes its place on the screen.
   */
  hidden?: boolean;
}

/**
 * Offers signed-in users to install the app on their phone, which is told by
 * its screen being taller than wide.
 */
export function InstallPrompt({ hidden = false }: InstallPromptProps): ReactNode {
  const { user } = useAuth();
  const method = useInstallMethod();
  const upright = useUprightScreen();
  const openedAt = useOpenedAt();
  const [snoozedUntil, setSnoozedUntil] = useDevicePreference('trunfo.install.snoozedUntil', 0);
  const offered = !!user && !!method && upright && openedAt >= snoozedUntil;
  const snooze = (): void => setSnoozedUntil(Date.now() + SNOOZE);

  const install = async (): Promise<void> => {
    try {
      if ((await promptInstallation()) === 'dismissed') {
        snooze();
      }
    } catch (error) {
      console.error('[pwa] installation prompt failed', error);
    }
  };

  return (
    <>
      {/* The offer stays until it is answered, so the end of the page scrolls clear of it.
        The room stays while the offer is hidden, so the page doesn't jump. */}
      {offered && <Box aria-hidden sx={{ height: '9rem', flexShrink: 0 }} />}
      <Snackbar
        open={offered && !hidden}
        message={t(method === 'instructions' ? 'app.install.instructions' : 'app.install.offer')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{
          bottom: { xs: `calc(16px + ${BOTTOM_INSET})` },
          viewTransitionName: FIXED_LAYERS.installPrompt,
        }}
        action={
          method === 'instructions' ? (
            <Button color="secondary" size="small" sx={BUTTON} variant="contained" onClick={snooze}>
              {t('app.install.understood')}
            </Button>
          ) : (
            <>
              <Button color="inherit" size="small" sx={BUTTON} onClick={snooze}>
                {t('app.install.later')}
              </Button>
              <Button
                color="secondary"
                size="small"
                sx={BUTTON}
                variant="contained"
                onClick={install}
              >
                {t('app.install.accept')}
              </Button>
            </>
          )
        }
      />
    </>
  );
}

/**
 * When the user last opened the app or came back to it. A phone can keep a page
 * open for weeks, so the time it first loaded isn't enough.
 */
function useOpenedAt(): number {
  const [openedAt, setOpenedAt] = useState(() => Date.now());

  useEffect(() => {
    const update = (): void => {
      if (document.visibilityState === 'visible') {
        setOpenedAt(Date.now());
      }
    };

    document.addEventListener('visibilitychange', update);

    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  return openedAt;
}

/**
 * Whether the device's screen is taller than wide. The page is checked too,
 * since an iPhone gives the same screen size when it is on its side.
 */
function useUprightScreen(): boolean {
  const uprightPage = useMediaQuery('(orientation: portrait)', { noSsr: true });

  return uprightPage && window.screen.height > window.screen.width;
}
