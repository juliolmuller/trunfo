import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LINGER_MS, LiveSource, RETRY_FIRST_MS, RETRY_MAX_MS } from './live';

const stop = vi.fn();
const subscribe = vi.fn();
let source: LiveSource<string>;

/**
 * What the server answers to the latest listener.
 */
function answer(data: string): void {
  subscribe.mock.lastCall?.[1](data);
}

function fail(message = 'offline'): void {
  subscribe.mock.lastCall?.[2](new Error(message));
}

beforeEach(() => {
  vi.useFakeTimers();
  stop.mockReset();
  subscribe.mockReset().mockReturnValue(stop);
  source = new LiveSource<string>(subscribe);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('LiveSource', () => {
  describe('#follow', () => {
    it('tells every follower of a change, with a single listener', () => {
      const first = vi.fn();
      const second = vi.fn();

      source.follow('a', first);
      source.follow('a', second);
      answer('hello');

      expect(first).toHaveBeenCalledTimes(1);
      expect(second).toHaveBeenCalledTimes(1);
      expect(source.read('a')).toEqual({ data: 'hello', error: null });
      expect(subscribe).toHaveBeenCalledTimes(1);
    });

    it('keeps each key apart', () => {
      source.follow('a', vi.fn());
      answer('hello');

      expect(source.read('b')).toEqual({ data: undefined, error: null });
    });

    describe('when the last follower leaves', () => {
      it('stays live for whoever comes back soon', () => {
        source.follow('a', vi.fn())();
        vi.advanceTimersByTime(LINGER_MS - 1);
        answer('news');

        expect(source.read('a').data).toBe('news');

        source.follow('a', vi.fn());
        vi.advanceTimersByTime(LINGER_MS);

        expect(stop).not.toHaveBeenCalled();
        expect(subscribe).toHaveBeenCalledTimes(1);
      });

      it('stops listening and drops the data after a while', () => {
        const leave = source.follow('a', vi.fn());

        answer('hello');
        leave();
        vi.advanceTimersByTime(LINGER_MS);

        expect(stop).toHaveBeenCalledTimes(1);
        expect(source.read('a').data).toBeUndefined();
      });
    });

    describe('when the listener fails', () => {
      it('keeps the data it had, with the error, until a read works again', () => {
        source.follow('a', vi.fn());
        answer('hello');
        fail();

        expect(source.read('a')).toEqual({ data: 'hello', error: new Error('offline') });

        vi.advanceTimersByTime(RETRY_FIRST_MS);
        answer('back');

        expect(source.read('a')).toEqual({ data: 'back', error: null });
      });

      it('waits longer after each failure in a row, up to a cap', () => {
        source.follow('a', vi.fn());

        for (const wait of [2_000, 4_000, 8_000, 16_000, 32_000, RETRY_MAX_MS, RETRY_MAX_MS]) {
          const calls = subscribe.mock.calls.length;

          fail();
          vi.advanceTimersByTime(wait - 1);
          expect(subscribe).toHaveBeenCalledTimes(calls);

          vi.advanceTimersByTime(1);
          expect(subscribe).toHaveBeenCalledTimes(calls + 1);
        }
      });

      it('starts the wait over once a read works', () => {
        source.follow('a', vi.fn());
        fail();
        vi.advanceTimersByTime(RETRY_FIRST_MS);
        answer('hello');
        fail();
        vi.advanceTimersByTime(RETRY_FIRST_MS);

        expect(subscribe).toHaveBeenCalledTimes(3);
      });

      it('stops trying once nobody needs it', () => {
        const leave = source.follow('a', vi.fn());

        fail();
        source.forget('a');
        leave();
        vi.advanceTimersByTime(RETRY_MAX_MS);

        expect(subscribe).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('#load', () => {
    it('resolves with the first answer, which is there for whoever follows next', async () => {
      const loaded = source.load('a');

      answer('hello');

      await expect(loaded).resolves.toEqual({ data: 'hello', error: null });
      source.follow('a', vi.fn());
      expect(subscribe).toHaveBeenCalledTimes(1);
    });

    it('resolves at once with what is already known', async () => {
      source.follow('a', vi.fn());
      answer('hello');

      await expect(source.load('a')).resolves.toEqual({ data: 'hello', error: null });
    });

    it('resolves when the read fails', async () => {
      const loaded = source.load('a');

      fail();

      await expect(loaded).resolves.toEqual({ data: undefined, error: new Error('offline') });
    });

    it('gives up, and stops listening, when no answer comes and nobody follows', async () => {
      const loaded = source.load('a');

      vi.advanceTimersByTime(LINGER_MS);

      await expect(loaded).resolves.toEqual({ data: undefined, error: null });
      expect(stop).toHaveBeenCalledTimes(1);
    });
  });

  describe('#forget', () => {
    it('drops at once what nobody follows', () => {
      source.follow('a', vi.fn())();
      answer('hello');
      source.forget();

      expect(source.read('a').data).toBeUndefined();
      expect(stop).toHaveBeenCalledTimes(1);
    });

    it('drops what someone follows as soon as they leave', () => {
      const leave = source.follow('a', vi.fn());

      answer('hello');
      source.forget('a');
      expect(source.read('a').data).toBe('hello');

      leave();
      expect(source.read('a').data).toBeUndefined();
    });

    it('leaves the other keys alone', () => {
      source.follow('a', vi.fn())();
      answer('hello');
      source.forget('b');

      expect(source.read('a').data).toBe('hello');
    });
  });
});
