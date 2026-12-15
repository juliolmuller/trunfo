import {
  CssBaseline,
  ThemeProvider as MuiThemeProvider,
  type PaletteMode,
  StyledEngineProvider,
  type Theme,
  useTheme as useMuiTheme,
} from '@mui/material';
import { createContext, type ReactNode, use, useCallback, useMemo } from 'react';

import { useLocalStorage } from '~/helpers/hooks/useStorage';

export interface ThemeContextProps {
  isDark: boolean;
  isLight: boolean;
  mode: PaletteMode;
  setThemeMode: (mode: PaletteMode) => void;
  toggleThemeMode: () => void;
}

export interface ThemeProviderProps {
  children: ReactNode;
  dark: Theme;
  light: Theme;
}

export const ThemeContext = createContext({} as ThemeContextProps);

export function ThemeProvider({ children, dark, light }: ThemeProviderProps): ReactNode {
  const [mode, setMode] = useLocalStorage<PaletteMode>('theme', 'light');
  const isLight = mode === 'light';
  const isDark = mode === 'dark';
  const actualTheme = isLight ? light : dark;

  const toggleThemeMode = useCallback(() => {
    setMode(isLight ? 'dark' : 'light');
  }, [isLight, setMode]);
  const value = useMemo<ThemeContextProps>(() => {
    return {
      mode: mode as PaletteMode,
      isDark,
      isLight,
      setThemeMode: setMode,
      toggleThemeMode,
    };
  }, [mode, isDark, isLight, setMode, toggleThemeMode]);

  return (
    <ThemeContext value={value}>
      <StyledEngineProvider injectFirst>
        <MuiThemeProvider theme={actualTheme}>
          <CssBaseline />

          {children}
        </MuiThemeProvider>
      </StyledEngineProvider>
    </ThemeContext>
  );
}

export function useTheme(): Theme & ThemeContextProps {
  const context = use(ThemeContext);
  const theme = useMuiTheme();

  return {
    ...context,
    ...theme,
  };
}
