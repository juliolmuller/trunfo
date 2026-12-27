import BatteryAlertOutlined from '@mui/icons-material/BatteryAlertOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { type ReactNode, useEffect } from 'react';

import { useLowBattery } from '~/data/hooks';

import { useDialog } from '../../components/useDialog';
import { t } from '../../i18n/t';
import { APP_BAR_OFFSET } from '../../layout/PageContainer';
import { useEntryState } from '../../layout/useEntryState';
import { TransferDialog } from './TransferDialog';
import { type MatchView } from './types';

/**
 * Tall enough for a thumb, though the text is small.
 */
const BUTTON = { minHeight: 48 };

/**
 * Tells the owner of a match in progress that their device may turn off, which
 * leaves the match with nobody to run it, and offers to hand it over
 * (docs/decisions.md#d37-the-owner-is-warned-of-a-low-battery). It stays in
 * sight while the page scrolls, until the owner dismisses it or plugs the
 * device in. Dismissed, it comes back only if the battery recovers and gets low
 * again, or in another visit to the match.
 */
export function BatteryWarning({ view }: { view: MatchView }): ReactNode {
  const low = useLowBattery();
  const [dismissed, setDismissed] = useEntryState('match.lowBattery.dismissed', false);
  const { close, closer, dialog, open } = useDialog<'transfer'>();

  useEffect(() => {
    if (low === false) {
      setDismissed(false);
    }
  }, [low, setDismissed]);

  return (
    <>
      {low && !dismissed && (
        <Alert
          severity="warning"
          icon={<BatteryAlertOutlined />}
          action={
            <>
              <Button color="inherit" size="small" sx={BUTTON} onClick={() => setDismissed(true)}>
                {t('owner.lowBattery.dismiss')}
              </Button>
              <Button color="inherit" size="small" sx={BUTTON} onClick={() => open('transfer')}>
                {t('owner.transfer')}
              </Button>
            </>
          }
          sx={{
            'position': 'sticky',
            'top': APP_BAR_OFFSET,
            'zIndex': 'appBar',
            'alignItems': 'center',
            'border': 1,
            'borderColor': 'warning.main',
            // On a phone, the buttons go below the text.
            'flexWrap': { xs: 'wrap', sm: 'nowrap' },
            '& .MuiAlert-message': { flex: { xs: '1 1 70%', sm: 1 } },
            '& .MuiAlert-action': { pt: 0, whiteSpace: 'nowrap' },
          }}
        >
          {t('owner.lowBattery')}
        </Alert>
      )}
      {/* Apart from the warning, so plugging the device in doesn't close it. */}
      {dialog === 'transfer' && <TransferDialog view={view} onClose={close} closer={closer} />}
    </>
  );
}
