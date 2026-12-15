import { useCallback, useState } from 'react';

import { t } from '../i18n/t';
import { useFeedback } from './Feedback';

/**
 * Runs a write and tracks whether it is pending. A failure is logged for
 * developers and shown to the player in Portuguese.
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
