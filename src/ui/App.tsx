import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { type ReactNode } from 'react';
import { RouterProvider } from 'react-router';

import { AuthProvider } from '~/data/hooks';

import { FeedbackProvider } from './components/Feedback';
import { router } from './router';
import { theme } from './theme/theme';

export function App(): ReactNode {
  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline enableColorScheme />
      <AuthProvider>
        <FeedbackProvider>
          <RouterProvider router={router} />
        </FeedbackProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
