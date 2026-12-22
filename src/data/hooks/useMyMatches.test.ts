import { act, renderHook } from '@testing-library/react';
import { type FirestoreError } from 'firebase/firestore';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Match } from '~/domain/types';
import { buildMatch } from '~/test/factories';

import { subscribeMyMatches, subscribeOfferedMatches } from '../matches';
import { RETRY_FIRST_MS, RETRY_MAX_MS, useMyMatches, useOfferedMatches } from './useMyMatches';

vi.mock('../matches', () => ({ subscribeMyMatches: vi.fn(), subscribeOfferedMatches: vi.fn() }));

type OnMatches = (matches: Match[]) => void;
type OnError = (error: FirestoreError) => void;

const listeners = new Map<string, { onError: OnError; onMatches: OnMatches }>();
const unsubscribe = vi.fn();

beforeEach(() => {
  listeners.clear();
  unsubscribe.mockClear();
  vi.mocked(subscribeMyMatches).mockImplementation((userId, onMatches, onError) => {
    listeners.set(userId, { onMatches, onError });

    return unsubscribe;
  });
});

/**
 * A Firestore error as the SDK reports it; its constructor is private.
 */
function firestoreError(message: string): FirestoreError {
  return Object.assign(new Error(message), { code: 'unavailable' }) as FirestoreError;
}

function emit(userId: string): { onError: OnError; onMatches: OnMatches } {
  const listener = listeners.get(userId);

  if (!listener) {
    throw new Error(`No subscription for ${userId}`);
  }

  return listener;
}

describe('useMyMatches', () => {
  describe('when signed out', () => {
    it('is empty and does not subscribe', () => {
      const { result } = renderHook(() => useMyMatches(null));

      expect(result.current).toEqual({ matches: undefined, error: null });
      expect(subscribeMyMatches).not.toHaveBeenCalled();
    });
  });

  it("returns the user's matches as they arrive", () => {
    const { result } = renderHook(() => useMyMatches('ana'));
    const matches = [buildMatch({ id: 'm1' })];

    act(() => emit('ana').onMatches(matches));

    expect(result.current).toEqual({ matches, error: null });
  });

  it('keeps the loaded matches when a later read fails', () => {
    const { result } = renderHook(() => useMyMatches('ana'));
    const matches = [buildMatch({ id: 'm1' })];
    const error = firestoreError('offline');

    act(() => emit('ana').onMatches(matches));
    act(() => emit('ana').onError(error));

    expect(result.current).toEqual({ matches, error });
  });

  describe('when its listener fails', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('listens again after a pause', () => {
      renderHook(() => useMyMatches('ana'));

      act(() => emit('ana').onError(firestoreError('offline')));
      act(() => vi.advanceTimersByTime(RETRY_FIRST_MS - 1));
      expect(subscribeMyMatches).toHaveBeenCalledTimes(1);

      act(() => vi.advanceTimersByTime(1));
      expect(subscribeMyMatches).toHaveBeenCalledTimes(2);
    });

    it('clears the error once a read works again', () => {
      const { result } = renderHook(() => useMyMatches('ana'));
      const matches = [buildMatch({ id: 'm1' })];

      act(() => emit('ana').onError(firestoreError('offline')));
      act(() => vi.advanceTimersByTime(RETRY_FIRST_MS));
      act(() => emit('ana').onMatches(matches));

      expect(result.current).toEqual({ matches, error: null });
    });

    it('waits longer after each failure in a row, up to a cap', () => {
      renderHook(() => useMyMatches('ana'));

      const waits: number[] = [];

      for (let attempt = 0; attempt < 7; attempt += 1) {
        const calls = vi.mocked(subscribeMyMatches).mock.calls.length;

        act(() => emit('ana').onError(firestoreError('offline')));

        let waited = 0;

        while (
          vi.mocked(subscribeMyMatches).mock.calls.length === calls
          && waited < 2 * RETRY_MAX_MS
        ) {
          act(() => vi.advanceTimersByTime(1_000));
          waited += 1_000;
        }

        waits.push(waited);
      }

      expect(waits).toEqual([2_000, 4_000, 8_000, 16_000, 32_000, RETRY_MAX_MS, RETRY_MAX_MS]);
    });

    it('starts the wait over once a read works', () => {
      renderHook(() => useMyMatches('ana'));

      act(() => emit('ana').onError(firestoreError('offline')));
      act(() => vi.advanceTimersByTime(RETRY_FIRST_MS));
      act(() => emit('ana').onMatches([]));
      act(() => emit('ana').onError(firestoreError('offline')));
      act(() => vi.advanceTimersByTime(RETRY_FIRST_MS));

      expect(subscribeMyMatches).toHaveBeenCalledTimes(3);
    });

    it('stops trying once the user leaves', () => {
      const { unmount } = renderHook(() => useMyMatches('ana'));

      act(() => emit('ana').onError(firestoreError('offline')));
      unmount();
      act(() => vi.advanceTimersByTime(RETRY_MAX_MS));

      expect(subscribeMyMatches).toHaveBeenCalledTimes(1);
    });
  });

  describe('when the user changes', () => {
    it("never shows the previous user's matches", () => {
      const { result, rerender } = renderHook(({ userId }) => useMyMatches(userId), {
        initialProps: { userId: 'ana' },
      });

      act(() => emit('ana').onMatches([buildMatch({ id: 'm1' })]));
      rerender({ userId: 'bia' });

      expect(result.current).toEqual({ matches: undefined, error: null });
      expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it("never shows the previous user's matches next to the new user's error", () => {
      const { result, rerender } = renderHook(({ userId }) => useMyMatches(userId), {
        initialProps: { userId: 'ana' },
      });
      const error = firestoreError('denied');

      act(() => emit('ana').onMatches([buildMatch({ id: 'm1' })]));
      rerender({ userId: 'bia' });
      act(() => emit('bia').onError(error));

      expect(result.current).toEqual({ matches: undefined, error });
    });
  });

  describe('when the same user signs out and back in', () => {
    it('does not show the error from the earlier session', () => {
      const { result, rerender } = renderHook(
        ({ userId }: { userId: null | string }) => useMyMatches(userId),
        { initialProps: { userId: 'ana' as null | string } },
      );

      act(() => emit('ana').onError(firestoreError('offline')));
      rerender({ userId: null });
      rerender({ userId: 'ana' });

      expect(result.current).toEqual({ matches: undefined, error: null });
    });

    it('does not show the matches from the earlier session', () => {
      const { result, rerender } = renderHook(
        ({ userId }: { userId: null | string }) => useMyMatches(userId),
        { initialProps: { userId: 'ana' as null | string } },
      );

      act(() => emit('ana').onMatches([buildMatch({ id: 'm1' })]));
      rerender({ userId: null });
      rerender({ userId: 'ana' });

      expect(result.current).toEqual({ matches: undefined, error: null });
    });
  });
});

describe('useOfferedMatches', () => {
  it('lists the matches offered to the user', () => {
    const offered = [
      buildMatch({
        id: 'offered',
        offer: { id: 'o1', madeAt: new Date(0), userId: 'u1', name: 'Bia' },
      }),
    ];

    vi.mocked(subscribeOfferedMatches).mockImplementation((_userId, onMatches) => {
      onMatches(offered);

      return unsubscribe;
    });

    const { result } = renderHook(() => useOfferedMatches('u1'));

    expect(result.current.matches).toEqual(offered);
    expect(subscribeOfferedMatches).toHaveBeenCalledWith(
      'u1',
      expect.any(Function),
      expect.any(Function),
    );
  });
});
