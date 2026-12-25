import { type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { useFeedbackShowing } from '../components/Feedback';
import { InstallPrompt } from './InstallPrompt';
import { UpdatePrompt } from './UpdatePrompt';

/**
 * What the app itself has to say at the bottom of the screen, one at a time. A
 * new version comes before the offer to install, and both wait for the short
 * messages about what the person just did, which show in the same place.
 */
export function AppPrompts(): ReactNode {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const feedbackShowing = useFeedbackShowing();

  return (
    <>
      <UpdatePrompt
        open={needRefresh && !feedbackShowing}
        onLater={() => setNeedRefresh(false)}
        onReload={() => updateServiceWorker(true)}
      />
      <InstallPrompt hidden={needRefresh || feedbackShowing} />
    </>
  );
}
