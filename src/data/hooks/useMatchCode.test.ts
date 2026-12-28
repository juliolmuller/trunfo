import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { matchCodeSource } from '../matchSources';
import { useMatchCode } from './useMatchCode';

const data = vi.hoisted(() => ({
  assignMatchCode: vi.fn(() => Promise.resolve()),
  subscribeMatchCode: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('../matches', () => data);

/**
 * What the database answers to the latest subscription.
 */
function answer(code: null | string): void {
  act(() => data.subscribeMatchCode.mock.lastCall?.[1](code));
}

beforeEach(() => {
  matchCodeSource.forget();
  vi.clearAllMocks();
  data.subscribeMatchCode.mockReturnValue(data.unsubscribe);
});

describe('useMatchCode', () => {
  it('returns the code to someone who may see it', () => {
    const { result } = renderHook(() => useMatchCode('m1', { canSee: true, isOwner: false }));

    answer('K7M2QX');

    expect(result.current).toBe('K7M2QX');
    expect(data.assignMatchCode).not.toHaveBeenCalled();
  });

  it('does not ask for the code for anyone else', () => {
    const { result } = renderHook(() => useMatchCode('m1', { canSee: false, isOwner: false }));

    expect(result.current).toBeNull();
    expect(data.subscribeMatchCode).not.toHaveBeenCalled();
  });

  it('hides the code from someone who may no longer see it', () => {
    const { rerender, result } = renderHook(
      ({ canSee }) => useMatchCode('m1', { canSee, isOwner: false }),
      { initialProps: { canSee: true } },
    );

    answer('K7M2QX');
    rerender({ canSee: false });

    expect(result.current).toBeNull();
    expect(data.unsubscribe).toHaveBeenCalled();
  });

  it('hides the code once the database refuses it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { result, unmount } = renderHook(() =>
      useMatchCode('m1', { canSee: true, isOwner: false }),
    );

    answer('K7M2QX');
    act(() => data.subscribeMatchCode.mock.lastCall?.[2](new Error('permission-denied')));

    expect(result.current).toBeNull();
    unmount();

    // Coming back within the few minutes the code is kept changes nothing.
    expect(
      renderHook(() => useMatchCode('m1', { canSee: true, isOwner: false })).result.current,
    ).toBeNull();
  });

  describe('when the match has no code', () => {
    it('gives it one for its owner', () => {
      renderHook(() => useMatchCode('m1', { canSee: true, isOwner: true }));
      answer(null);

      expect(data.assignMatchCode).toHaveBeenCalledWith('m1');
    });

    it('leaves it for the owner to do', () => {
      renderHook(() => useMatchCode('m1', { canSee: true, isOwner: false }));
      answer(null);

      expect(data.assignMatchCode).not.toHaveBeenCalled();
    });
  });
});
