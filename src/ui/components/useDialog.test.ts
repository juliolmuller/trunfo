import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useDialog } from './useDialog';

describe('useDialog', () => {
  it('closes the dialog an action started in', () => {
    const { result } = renderHook(() => useDialog<'close'>());

    act(() => result.current.open('close'));

    const closeIt = result.current.closer();

    act(() => closeIt());

    expect(result.current.dialog).toBeNull();
  });

  it('leaves alone the same dialog opened again after the action started', () => {
    const { result } = renderHook(() => useDialog<'close'>());

    act(() => result.current.open('close'));

    const closeFirst = result.current.closer();

    act(() => result.current.close());
    act(() => result.current.open('close'));
    act(() => closeFirst());

    expect(result.current.dialog).toBe('close');
  });

  it('leaves alone another dialog opened after the action started', () => {
    const { result } = renderHook(() => useDialog<'close' | 'transfer'>());

    act(() => result.current.open('close'));

    const closeFirst = result.current.closer();

    act(() => result.current.open('transfer'));
    act(() => closeFirst());

    expect(result.current.dialog).toBe('transfer');
  });
});
