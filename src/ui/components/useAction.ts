import { useCallback, useState } from 'react';

import { t } from '../i18n/t';
import { useFeedback } from './Feedback';

/**
 * Runs a write and tracks whether it is pending. A failure is logged for
 * developers and shown to the player in Portuguese. Offline, the match on the
 * screen is the device's read-only copy (docs/decisions.md), so nothing is
 * written: Firestore would queue the write and apply it on reconnecting, after
 * the match may have moved on.
 */
export function useAction(): {
  pending: boolean;
  run: (
    action: () => Promise<unknown>,
    options?: { error?: string; success?: string },
  ) => Promise<boolean>;
} {
  const { notify } = useFeedback();
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (action: () => Promise<unknown>, options: { error?: string; success?: string } = {}) => {
      if (!navigator.onLine) {
        notify(t('app.offlineAction'), 'error');

        return false;
      }

      setPending(true);

      try {
        await action();

        if (options.success) {
          notify(options.success, 'success');
        }

        return true;
      } catch (error) {
        console.error('[action] failed', error);
        notify(options.error ?? t('match.actionError'), 'error');

        return false;
      } finally {
        setPending(false);
      }
    },
    [notify],
  );

  return { pending, run };
}
