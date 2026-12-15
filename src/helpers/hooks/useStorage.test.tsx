import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLocalStorage, useSessionStorage } from './useStorage';

describe('useLocalStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('when the storage has no value for the key', () => {
    it('uses the initial value and persists it under the TRUNFO namespace', () => {
      const { result } = renderHook(() => useLocalStorage('theme', 'light'));

      expect(result.current[0]).toBe('light');
      expect(localStorage.getItem('TRUNFO::theme')).toBe('"light"');
    });
  });

  describe('when the storage already has a value for the key', () => {
    it('restores the stored value instead of the initial one', () => {
      localStorage.setItem('TRUNFO::theme', '"dark"');

      const { result } = renderHook(() => useLocalStorage('theme', 'light'));

      expect(result.current[0]).toBe('dark');
    });
  });

  describe('when the stored value is not valid JSON', () => {
    it('falls back to the initial value', () => {
      localStorage.setItem('TRUNFO::theme', 'not-json');

      const { result } = renderHook(() => useLocalStorage('theme', 'light'));

      expect(result.current[0]).toBe('light');
    });
  });

  describe('when the key is empty', () => {
    it('throws a TypeError', () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => renderHook(() => useLocalStorage('', 'light'))).toThrow(TypeError);
    });
  });

  describe('when the setter is called', () => {
    it('updates the value and writes it to storage', () => {
      const { result } = renderHook(() => useLocalStorage('theme', 'light'));

      act(() => result.current[1]('dark'));

      expect(result.current[0]).toBe('dark');
      expect(localStorage.getItem('TRUNFO::theme')).toBe('"dark"');
    });

    it('supports functional updates based on the current value', () => {
      const { result } = renderHook(() => useLocalStorage<number>('count', 1));

      act(() => result.current[1]((current) => current + 1));

      expect(result.current[0]).toBe(2);
      expect(localStorage.getItem('TRUNFO::count')).toBe('2');
    });
  });
});

describe('useSessionStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('when both storages contain the same key', () => {
    it('reads and writes only the session storage', () => {
      localStorage.setItem('TRUNFO::mode', '"local"');
      sessionStorage.setItem('TRUNFO::mode', '"session"');

      const { result } = renderHook(() => useSessionStorage('mode', 'fallback'));

      expect(result.current[0]).toBe('session');

      act(() => result.current[1]('updated'));

      expect(sessionStorage.getItem('TRUNFO::mode')).toBe('"updated"');
      expect(localStorage.getItem('TRUNFO::mode')).toBe('"local"');
    });
  });
});
