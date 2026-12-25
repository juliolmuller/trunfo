import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

import { BOTTOM_INSET } from '../layout/bottomBar';
import { FIXED_LAYERS } from '../layout/fixedLayers';

type Severity = 'error' | 'info' | 'success';

interface FeedbackApi {
  notify: (message: string, severity?: Severity) => void;
}

const FeedbackContext = createContext<FeedbackApi>({ notify: () => undefined });
const FeedbackShowingContext = createContext(false);

/**
 * Short messages at the bottom of the screen: saved, copied, failed.
 */
export function FeedbackProvider({ children }: { children: ReactNode }): ReactNode {
  const [current, setCurrent] = useState<{
    key: number;
    message: string;
    severity: Severity;
  } | null>(null);

  const notify = useCallback((message: string, severity: Severity = 'info') => {
    setCurrent({ message, severity, key: Date.now() });
  }, []);

  const api = useMemo(() => ({ notify }), [notify]);

  return (
    <FeedbackContext value={api}>
      <FeedbackShowingContext value={!!current}>{children}</FeedbackShowingContext>
      <Snackbar
        key={current?.key}
        open={!!current}
        autoHideDuration={current?.severity === 'error' ? 6000 : 3000}
        onClose={(_, reason) => reason !== 'clickaway' && setCurrent(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{
          bottom: { xs: `calc(16px + ${BOTTOM_INSET})` },
          viewTransitionName: FIXED_LAYERS.feedback,
        }}
      >
        <Alert
          severity={current?.severity ?? 'info'}
          variant="filled"
          onClose={() => setCurrent(null)}
          sx={{ width: '100%' }}
        >
          {current?.message}
        </Alert>
      </Snackbar>
    </FeedbackContext>
  );
}

export function useFeedback(): FeedbackApi {
  return useContext(FeedbackContext);
}

/**
 * Whether a message is on the screen now, for whatever else shows in its place.
 */
export function useFeedbackShowing(): boolean {
  return useContext(FeedbackShowingContext);
}
