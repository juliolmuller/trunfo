import type * as database from 'firebase/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { claimMatch, RELEASE_DELAY } from './instance';

interface Place {
  connections?: Record<string, true>;
  holder: string;
}

interface Ref {
  key: string;
  path: string;
}

type Listener = (snapshot: { val: () => unknown }) => void;

const PLACE = 'instances/m1/ana';
const THERE: Place = { holder: 'there', connections: { c9: true } };

/**
 * Just enough of the Realtime Database: one place, who listens to it and to the
 * state of the connection, and a log of the writes in the order the server gets
 * them.
 */
const placeListeners = new Set<Listener>();
const connectionListeners = new Set<Listener>();
let cancel: ((error: Error) => void) | undefined;
let place: null | Place = null;
let connected = true;
let keys = 0;
let log: string[] = [];
/**
 * Whether the server answers requests, or they are lost with the connection.
 */
let answers = true;

const known = new Set<string>();

/**
 * Changes who uses the match, as the server or another instance does.
 */
function change(next: null | Place): void {
  place = next;
  placeListeners.forEach((listener) => listener({ val: () => place }));
}

function connect(value: boolean): void {
  connected = value;
  connectionListeners.forEach((listener) => listener({ val: () => connected }));
}

const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);
const answer = <T>(value: T): Promise<T> =>
  answers ? Promise.resolve(value) : new Promise(() => undefined);

vi.mock('./instanceId', () => ({
  instanceId: 'here',
  forgetPlace: (key: string) => known.delete(key),
  isKnownPlace: (key: string) => known.has(key),
  rememberPlace: (key: string) => known.add(key),
}));
vi.mock('./realtimeDatabase', () => ({ realtimeDatabase: () => ({}) }));

vi.mock('firebase/database', async (importOriginal) => {
  const original = await importOriginal<typeof database>();

  return {
    ...original,
    ref: (_db: unknown, path: string) => ({ path }),
    push: ({ path }: Ref) => {
      keys += 1;

      return { key: `c${keys}`, path: `${path}/c${keys}` };
    },
    onValue: ({ path }: Ref, listener: Listener, onCancel?: (error: Error) => void) => {
      const isPlace = path === PLACE;
      const listeners = isPlace ? placeListeners : connectionListeners;

      cancel = onCancel ?? cancel;
      listeners.add(listener);
      listener({ val: () => (isPlace ? place : connected) });

      return () => listeners.delete(listener);
    },
    runTransaction: async (_ref: Ref, update: (current: null | Place) => Place | undefined) => {
      const next = update(place);

      if (next !== undefined) {
        log.push('claim');
        change(next);
      }

      return answer({ committed: next !== undefined });
    },
    remove: ({ key, path }: Ref) => {
      log.push(`remove ${path}`);

      if (place?.connections?.[key]) {
        const { [key]: _, ...rest } = place.connections;

        change({
          holder: place.holder,
          ...(Object.keys(rest).length ? { connections: rest } : {}),
        });
      }

      return answer(undefined);
    },
    onDisconnect: ({ path }: Ref) => ({
      cancel: () => answer(undefined),
      remove: () => {
        log.push(`onDisconnect ${path}`);

        return answer(undefined);
      },
    }),
  };
});

const onTaken = vi.fn();
const onUsable = vi.fn();
const onError = vi.fn();
let leave: (() => void) | undefined;

async function claim(takeOver = false): Promise<void> {
  leave = claimMatch('m1', 'ana', { onError, onTaken, onUsable, takeOver });
  await settle();
}

beforeEach(() => {
  vi.useFakeTimers();
  placeListeners.clear();
  connectionListeners.clear();
  known.clear();
  cancel = undefined;
  place = null;
  connected = true;
  answers = true;
  keys = 0;
  log = [];
  onTaken.mockReset();
  onUsable.mockReset();
  onError.mockReset();
  leave = undefined;
});

afterEach(() => {
  leave?.();
  vi.useRealTimers();
});

describe('claimMatch', () => {
  it('takes a free place, asking the server first to free it on disconnection', async () => {
    await claim();

    expect(log).toEqual([`onDisconnect ${PLACE}/connections/c1`, 'claim']);
    expect(place).toEqual({ holder: 'here', connections: { c1: true } });
    expect(onUsable).toHaveBeenCalled();
    expect(onTaken).not.toHaveBeenCalled();
  });

  it('gives way to an instance already in use, and leaves it alone', async () => {
    place = THERE;
    await claim();

    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(onUsable).not.toHaveBeenCalled();
    expect(place).toEqual(THERE);
    expect(placeListeners.size + connectionListeners.size).toBe(0);
  });

  it('takes the place of an instance that is gone', async () => {
    place = { holder: 'there' };
    await claim();

    expect(place).toEqual({ holder: 'here', connections: { c1: true } });
  });

  it('gives way when another instance takes the place while this one claims it', async () => {
    leave = claimMatch('m1', 'ana', { onError, onTaken, onUsable, takeOver: false });
    // It hasn't told anyone yet, but the server already knows.
    place = THERE;
    await settle();

    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(place).toEqual(THERE);
  });

  it('gives way once another instance takes over, and does not come back alone', async () => {
    await claim();
    change(THERE);
    change({ holder: 'there' });
    await settle();

    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(place).toEqual({ holder: 'there' });
  });

  describe('when it was offline', () => {
    it('claims the place again with a new connection, if nobody took it', async () => {
      await claim();
      connect(false);
      connect(true);
      await settle();

      expect(place).toEqual({ holder: 'here', connections: { c2: true } });
      expect(onTaken).not.toHaveBeenCalled();
    });

    it('gives way to one that took over meanwhile, even if it is gone', async () => {
      await claim();
      connect(false);
      change({ holder: 'there' });
      connect(true);
      await settle();

      expect(onTaken).toHaveBeenCalledTimes(1);
      expect(place).toEqual({ holder: 'there' });
    });

    it.each([false, true])(
      'starts over when the answer was lost (taking over: %s)',
      async (takeOver) => {
        place = takeOver ? THERE : null;
        answers = false;
        await claim(takeOver);
        expect(log).toEqual([`onDisconnect ${PLACE}/connections/c1`]);

        answers = true;
        connect(false);
        connect(true);
        await settle();

        expect(place).toEqual({ holder: 'here', connections: { c2: true } });
        expect(onTaken).not.toHaveBeenCalled();
      },
    );
  });

  describe('when the connection drops after the claim is sent', () => {
    async function claimUnanswered(takeOver: boolean): Promise<void> {
      leave = claimMatch('m1', 'ana', { onError, onTaken, onUsable, takeOver });
      // The server gets the claim, but its answer is lost.
      answers = false;
      await settle();
      expect(place).toEqual({ holder: 'here', connections: { c1: true } });
      connect(false);
      answers = true;
    }

    it.each([false, true])('keeps the place it got (taking over: %s)', async (takeOver) => {
      place = takeOver ? THERE : null;
      await claimUnanswered(takeOver);
      connect(true);
      await settle();

      expect(place).toEqual({ holder: 'here', connections: { c2: true } });
      expect(onTaken).not.toHaveBeenCalled();
    });

    it.each([
      { takeOver: false, next: THERE },
      { takeOver: false, next: { holder: 'there' } },
      { takeOver: true, next: THERE },
      { takeOver: true, next: { holder: 'there' } },
    ])(
      'gives way to a later takeover (taking over: $takeOver, now: $next)',
      async ({ takeOver, next }) => {
        place = takeOver ? THERE : null;
        await claimUnanswered(takeOver);
        change(next);
        connect(true);
        await settle();

        expect(onTaken).toHaveBeenCalledTimes(1);
        expect(place).toEqual(next);
      },
    );
  });

  describe('after a reload', () => {
    it('keeps its place, which the end of the connection before does not free', async () => {
      place = { holder: 'here', connections: { c0: true } };
      known.add('m1/ana');
      await claim();

      expect(place).toEqual({ holder: 'here', connections: { c0: true, c1: true } });

      change({ holder: 'here', connections: { c1: true } });
      expect(onTaken).not.toHaveBeenCalled();
    });

    it('still gives way to one that came next, even if it is gone', async () => {
      place = { holder: 'there' };
      known.add('m1/ana');
      await claim();

      expect(onTaken).toHaveBeenCalledTimes(1);
      expect(place).toEqual({ holder: 'there' });
    });
  });

  describe('when taking over', () => {
    it('takes the place from the instance in use', async () => {
      place = THERE;
      await claim(true);

      expect(place).toEqual({ holder: 'here', connections: { c1: true } });
      expect(onTaken).not.toHaveBeenCalled();
    });

    it('can be used only once the server confirms it', async () => {
      place = THERE;
      answers = false;
      await claim(true);

      expect(onUsable).not.toHaveBeenCalled();
    });

    it('can be used at once while offline', async () => {
      connected = false;
      await claim(true);

      expect(onUsable).toHaveBeenCalled();
    });

    it('gives way in turn to the next that takes over', async () => {
      await claim(true);
      change(THERE);

      expect(onTaken).toHaveBeenCalledTimes(1);
    });
  });

  it('reports a failure without giving way', async () => {
    const error = new Error('permission_denied');

    await claim();
    cancel?.(error);

    expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    expect(onTaken).not.toHaveBeenCalled();
  });

  describe('when leaving', () => {
    it('frees only its own connection, a moment later, and forgets the place', async () => {
      await claim();
      leave?.();
      expect(place?.connections).toEqual({ c1: true });

      await vi.advanceTimersByTimeAsync(RELEASE_DELAY);

      expect(place).toEqual({ holder: 'here' });
      expect(known.size).toBe(0);
      expect(placeListeners.size + connectionListeners.size).toBe(0);
    });

    it('keeps the place when another page of the match claims it', async () => {
      await claim();
      leave?.();
      await claim();
      await vi.advanceTimersByTimeAsync(RELEASE_DELAY);

      expect(place).toEqual({ holder: 'here', connections: { c2: true } });
      expect(onTaken).not.toHaveBeenCalled();
    });

    it('claims nothing after', async () => {
      claimMatch('m1', 'ana', { onError, onTaken, onUsable, takeOver: false })();
      await settle();

      expect(log).toEqual([`onDisconnect ${PLACE}/connections/c1`]);
    });

    it('still remembers the place when it was taken', async () => {
      place = THERE;
      await claim();
      leave?.();

      expect(known.has('m1/ana')).toBe(true);
    });
  });
});
