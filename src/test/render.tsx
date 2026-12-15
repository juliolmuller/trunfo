import { ThemeProvider } from '@mui/material/styles';
import { render, type RenderResult } from '@testing-library/react';
import { type ReactElement } from 'react';

import { theme } from '~/ui/theme/theme';

export function renderWithTheme(element: ReactElement): RenderResult {
  return render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);
}
