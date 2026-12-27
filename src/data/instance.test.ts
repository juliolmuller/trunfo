import type * as database from 'firebase/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { claimMatch } from './instance';

type Instances = null | Record<string, true>;

const PLACE = 'instances/m1/ana';

/**
 * Just enough of the Realtime Database: the instances in use in one match, who
 * listens to them, and a log of the writes in the order the server gets them.
 */
const listeners = new Set<(snapshot: { val: () => Instances }) => void>();
let cancel: ((error: Error) => void) | undefined;
let inUse: Instances = null;
let log: string[] = [];

/**
 * Changes who uses the match, as the server or another instance does.
 */
function change(next: Instances): void {
  inUse = next;
  listeners.forEach((listener) => listener({ val: () => inUse }));
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

vi.mock('./instanceId', () => ({ instanceId: 'here' }));
vi.mock('./realtimeDatabase', () => ({ realtimeDatabase: () => ({}) }));

vi.mock('firebase/database', async (importOriginal) => {
  const original = await importOriginal<typeof database>();

  interface Ref {
    path: string;
  }

  return {
    ...original,
    ref: (_db: unknown, path: string) => ({ path }),
    onValue: (
      _ref: Ref,
      listener: (snapshot: { val: () => Instances }) => void,
      onCancel: (error: Error) => void,
    ) => {
      listeners.add(listener);
      cancel = onCancel;
      listener({ val: () => inUse });

      return () => listeners.delete(listener);
    },
    runTransaction: (_ref: Ref, update: (current: Instances) => Instances | undefined) => {
      const next = update(inUse);

      if (next !== undefined) {
        log.push('claim');
        change(next);
      }

      return Promise.resolve({ committed: next !== undefined });
    },
    set: (_ref: Ref, value: Instances) => {
      log.push('take over');
      change(value);

      return Promise.resolve();
    },
    remove: ({ path }: Ref) => {
      log.push(`remove ${path}`);

      return Promise.resolve();
    },
    onDisconnect: ({ path }: Ref) => ({
      remove: () => {
        log.push(`onDisconnect ${path}`);

        return Promise.resolve();
      },
    }),
  };
});

const onTaken = vi.fn();
const onError = vi.fn();
let leave: (() => void) | undefined;

async function claim(takeOver = false): Promise<void> {
  leave = claimMatch('m1', 'ana', { onError, onTaken, takeOver });
  await settle();
}

beforeEach(() => {
  listeners.clear();
  cancel = undefined;
  inUse = null;
  log = [];
  onTaken.mockReset();
  onError.mockReset();
  leave = undefined;
});

afterEach(() => leave?.());

describe('claimMatch', () => {
  it('takes a free place, asking the server first to free it on disconnection', async () => {
    await claim();

    expect(log).toEqual([`onDisconnect ${PLACE}/here`, 'claim']);
    expect(inUse).toEqual({ here: true });
    expect(onTaken).not.toHaveBeenCalled();
  });

  it('gives way to an instance already in use, and leaves it alone', async () => {
    inUse = { there: true };
    await claim();

    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(inUse).toEqual({ there: true });
    expect(listeners.size).toBe(0);
  });

  it('gives way when another instance takes the place while this one claims it', async () => {
    leave = claimMatch('m1', 'ana', { onError, onTaken, takeOver: false });
    // It hasn't told anyone yet, but the server already knows.
    inUse = { there: true };
    await settle();

    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(inUse).toEqual({ there: true });
  });

  it('gives way once another instance takes over, and does not come back alone', async () => {
    await claim();
    change({ there: true });
    change(null);
    await settle();

    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(inUse).toBeNull();
  });

  describe('when the server removes the entry with nobody else there', () => {
    it('claims the place again', async () => {
      await claim();
      change(null);
      await settle();

      expect(inUse).toEqual({ here: true });
      expect(onTaken).not.toHaveBeenCalled();
    });
  });

  describe('when the place is still of this instance, from before a reload', () => {
    it('keeps it, and asks again for it to be freed on disconnection', async () => {
      inUse = { here: true };
      await claim();

      expect(log).toEqual([`onDisconnect ${PLACE}/here`, 'claim']);
      expect(onTaken).not.toHaveBeenCalled();
    });
  });

  describe('when taking over', () => {
    it('takes the place from the instance in use', async () => {
      inUse = { there: true };
      await claim(true);

      expect(log[1]).toBe('take over');
      expect(inUse).toEqual({ here: true });
      expect(onTaken).not.toHaveBeenCalled();
    });

    it('gives way in turn to the next that takes over', async () => {
      await claim(true);
      change({ there: true });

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

  it('frees only its own entry when leaving, and claims nothing after', async () => {
    const stop = claimMatch('m1', 'ana', { onError, onTaken, takeOver: false });

    stop();
    await settle();

    expect(log).toEqual([`onDisconnect ${PLACE}/here`, `remove ${PLACE}/here`]);
    expect(listeners.size).toBe(0);
  });
});
