import { act, renderHook } from '@testing-library/react';
import { type FirestoreError } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Match } from '~/domain/types';
import { buildMatch } from '~/test/factories';

import { subscribeMyMatches, subscribeOfferedMatches } from '../matches';
import { forgetUserMatches } from '../matchSources';
import { useMyMatches, useOfferedMatches } from './useMyMatches';

vi.mock('../matches', () => ({ subscribeMyMatches: vi.fn(), subscribeOfferedMatches: vi.fn() }));

type OnMatches = (matches: Match[]) => void;
type OnError = (error: FirestoreError) => void;

const listeners = new Map<string, { onError: OnError; onMatches: OnMatches }>();
const unsubscribe = vi.fn();

beforeEach(() => {
  // As if no earlier test had left its list behind.
  ['ana', 'bia', 'u1'].forEach(forgetUserMatches);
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

  describe('when the page opens again', () => {
    it('has the matches from the first render', () => {
      const matches = [buildMatch({ id: 'm1' })];
      const { unmount } = renderHook(() => useMyMatches('ana'));

      act(() => emit('ana').onMatches(matches));
      unmount();

      const { result } = renderHook(() => useMyMatches('ana'));

      expect(result.current).toEqual({ matches, error: null });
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
      // AuthProvider does it on every sign-out.
      forgetUserMatches('ana');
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
      // AuthProvider does it on every sign-out.
      forgetUserMatches('ana');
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
