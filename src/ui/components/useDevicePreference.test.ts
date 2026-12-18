import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useDevicePreference } from './useDevicePreference';

describe('useDevicePreference', () => {
  afterEach(() => localStorage.clear());

  it('starts from the initial value when nothing is stored', () => {
    const { result } = renderHook(() => useDevicePreference('test.pref', false));

    expect(result.current[0]).toBe(false);
  });

  it('keeps the choice for the next time', () => {
    const first = renderHook(() => useDevicePreference('test.pref', false));

    act(() => first.result.current[1](true));

    const second = renderHook(() => useDevicePreference('test.pref', false));

    expect(second.result.current[0]).toBe(true);
  });

  it('ignores a stored value that is not a yes or no', () => {
    localStorage.setItem('test.pref', '"maybe"');

    const { result } = renderHook(() => useDevicePreference('test.pref', true));

    expect(result.current[0]).toBe(true);
  });
});
