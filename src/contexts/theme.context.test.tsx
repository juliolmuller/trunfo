import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { darkTheme, lightTheme } from '~/config/theme';

import { ThemeProvider, useTheme } from './theme.context';

vi.mock('~/services/firebase', () => ({
  auth: { currentUser: null, onAuthStateChanged: vi.fn() },
  database: { ref: vi.fn() },
  firebase: {},
}));

function renderTheme() {
  return renderHook(() => useTheme(), {
    wrapper: ({ children }) => (
      <ThemeProvider light={lightTheme} dark={darkTheme}>
        {children}
      </ThemeProvider>
    ),
  });
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('when no theme is stored', () => {
    it('starts in light mode and persists the default', () => {
      const { result } = renderTheme();

      expect(result.current.mode).toBe('light');
      expect(result.current.isLight).toBe(true);
      expect(result.current.isDark).toBe(false);
      expect(localStorage.getItem('TRUNFO::theme')).toBe('"light"');
    });
  });

  describe('when a dark theme is stored', () => {
    it('starts in dark mode', () => {
      localStorage.setItem('TRUNFO::theme', '"dark"');

      const { result } = renderTheme();

      expect(result.current.mode).toBe('dark');
      expect(result.current.isDark).toBe(true);
      expect(result.current.isLight).toBe(false);
    });
  });

  describe('when the theme is toggled', () => {
    it('switches the mode and persists it', () => {
      const { result } = renderTheme();

      act(() => result.current.toggleThemeMode());

      expect(result.current.mode).toBe('dark');
      expect(result.current.isDark).toBe(true);
      expect(localStorage.getItem('TRUNFO::theme')).toBe('"dark"');
    });
  });

  describe('when a specific mode is set', () => {
    it('uses the given mode', () => {
      const { result } = renderTheme();

      act(() => result.current.setThemeMode('dark'));

      expect(result.current.mode).toBe('dark');
      expect(localStorage.getItem('TRUNFO::theme')).toBe('"dark"');
    });
  });
});
