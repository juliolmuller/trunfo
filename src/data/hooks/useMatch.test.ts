import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildMatch } from '~/test/factories';

import { handsSource, matchSource } from '../matchSources';
import { STALE_GRACE_MS, useMatch } from './useMatch';

const data = vi.hoisted(() => ({ subscribeHands: vi.fn(), subscribeMatch: vi.fn() }));

vi.mock('../matches', () => data);

const MATCH = buildMatch({ id: 'm1' });

function answerMatch(fromCache: boolean): void {
  act(() => data.subscribeMatch.mock.lastCall?.[1]({ data: MATCH, fromCache }));
}

beforeEach(() => {
  vi.useFakeTimers();
  matchSource.forget();
  handsSource.forget();
  data.subscribeMatch.mockReset().mockReturnValue(() => undefined);
  data.subscribeHands.mockReset().mockReturnValue(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useMatch', () => {
  it('has the match from the first render when another page just showed it', () => {
    const { unmount } = renderHook(() => useMatch('m1'));

    answerMatch(false);
    act(() => data.subscribeHands.mock.lastCall?.[1]([]));
    unmount();

    const { result } = renderHook(() => useMatch('m1'));

    expect(result.current).toEqual({ error: null, hands: [], match: MATCH, stale: false });
  });

  describe('with a copy from the device', () => {
    it('is not stale while the server may still answer in an instant', () => {
      const { result } = renderHook(() => useMatch('m1'));

      answerMatch(true);
      act(() => vi.advanceTimersByTime(STALE_GRACE_MS - 1));
      expect(result.current.stale).toBe(false);

      answerMatch(false);
      act(() => vi.advanceTimersByTime(STALE_GRACE_MS));
      expect(result.current.stale).toBe(false);
    });

    it('is stale once the server takes long to answer', () => {
      const { result } = renderHook(() => useMatch('m1'));

      answerMatch(true);
      act(() => vi.advanceTimersByTime(STALE_GRACE_MS));

      expect(result.current.stale).toBe(true);
    });

    it('is stale at once when offline', () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

      const { result } = renderHook(() => useMatch('m1'));

      answerMatch(true);

      expect(result.current.stale).toBe(true);
    });
  });
});
