import { type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { InstallPrompt } from './InstallPrompt';
import { UpdatePrompt } from './UpdatePrompt';

/**
 * What the app itself has to say at the bottom of the screen, one at a time. A
 * new version comes before the offer to install.
 */
export function AppPrompts(): ReactNode {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <>
      <UpdatePrompt
        open={needRefresh}
        onLater={() => setNeedRefresh(false)}
        onReload={() => updateServiceWorker(true)}
      />
      <InstallPrompt hidden={needRefresh} />
    </>
  );
}
