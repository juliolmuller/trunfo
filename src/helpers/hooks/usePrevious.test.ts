import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { usePrevious } from './usePrevious';

describe('usePrevious', () => {
  describe('when the value changes between renders', () => {
    it('starts undefined and returns the value from the previous render', () => {
      const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
        initialProps: { value: 1 },
      });

      expect(result.current).toBeUndefined();

      rerender({ value: 2 });
      expect(result.current).toBe(1);

      rerender({ value: 3 });
      expect(result.current).toBe(2);
    });
  });

  describe('when the value stays the same between renders', () => {
    it('keeps returning the same value', () => {
      const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
        initialProps: { value: 'same' },
      });

      rerender({ value: 'same' });
      rerender({ value: 'same' });

      expect(result.current).toBe('same');
    });
  });
});
