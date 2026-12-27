import type * as database from 'firebase/database';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type PresenceEntry } from '~/domain/presence';

import { connectToMatch } from './presence';

/**
 * Just enough of the Realtime Database: its listeners, by path, and a log of
 * the writes in the order the server gets them.
 */
const listeners = new Map<string, (snapshot: { val: () => unknown }) => void>();
const cancels = new Map<string, (error: Error) => void>();
let log: string[] = [];
let keys = 0;

vi.mock('./firebase', () => ({ app: {}, EMULATOR_HOST: '127.0.0.1', usesEmulators: false }));

vi.mock('firebase/database', async (importOriginal) => {
  const original = await importOriginal<typeof database>();

  interface Ref {
    path: string;
  }

  const write = (entry: string): Promise<void> => {
    log.push(entry);

    return Promise.resolve();
  };

  return {
    ...original,
    getDatabase: () => ({}),
    ref: (_db: unknown, path: string) => ({ path }),
    push: ({ path }: Ref) => {
      keys += 1;

      return { path: `${path}/c${keys}` };
    },
    onValue: (
      { path }: Ref,
      listener: (snapshot: { val: () => unknown }) => void,
      cancel?: (error: Error) => void,
    ) => {
      listeners.set(path, listener);

      if (cancel) {
        cancels.set(path, cancel);
      }

      return () => listeners.delete(path);
    },
    set: ({ path }: Ref, value: unknown) => write(`set ${path} ${String(value)}`),
    remove: ({ path }: Ref) => write(`remove ${path}`),
    onDisconnect: ({ path }: Ref) => ({
      remove: () => write(`onDisconnect ${path}`),
      cancel: () => write(`cancel ${path}`),
    }),
  };
});

const onChange = vi.fn<(entries: null | PresenceEntry[]) => void>();
const onError = vi.fn();
let leave: (() => void) | undefined;

function emit(path: string, value: unknown): void {
  listeners.get(path)?.({ val: () => value });
}

async function goOnline(): Promise<void> {
  emit('.info/connected', true);
  await new Promise((resolve) => setTimeout(resolve));
}

beforeEach(() => {
  listeners.clear();
  cancels.clear();
  log = [];
  keys = 0;
  onChange.mockReset();
  onError.mockReset();
  leave = undefined;
});

afterEach(() => leave?.());

describe('connectToMatch', () => {
  it('asks the server to remove the entry before adding it', async () => {
    leave = connectToMatch('m1', 'ana', onChange, onError);
    await goOnline();

    expect(log).toEqual(['onDisconnect presence/m1/c1', 'set presence/m1/c1 ana']);
  });

  it('adds a spectator without saying who they are', async () => {
    leave = connectToMatch('m1', null, onChange, onError);
    await goOnline();

    expect(log).toContain('set presence/m1/c1 true');
  });

  it('follows who is connected', async () => {
    leave = connectToMatch('m1', null, onChange, onError);
    await goOnline();
    emit('presence/m1', { c1: true, c2: 'ana' });

    expect(onChange).toHaveBeenLastCalledWith([null, 'ana']);
  });

  describe('when the connection drops and comes back', () => {
    it('replaces the entry with a new one', async () => {
      leave = connectToMatch('m1', null, onChange, onError);
      await goOnline();
      log = [];
      emit('.info/connected', false);
      await goOnline();

      expect(log).toEqual([
        'remove presence/m1/c1',
        'onDisconnect presence/m1/c2',
        'set presence/m1/c2 true',
      ]);
    });

    it('knows nobody meanwhile, even if the device has a last list', async () => {
      leave = connectToMatch('m1', null, onChange, onError);
      await goOnline();
      emit('presence/m1', { c1: true });
      emit('.info/connected', false);

      expect(onChange).toHaveBeenLastCalledWith(null);
    });
  });

  describe('when the server stops sending the list', () => {
    it('forgets the last one, even after the connection comes back', async () => {
      const error = new Error('permission_denied');

      leave = connectToMatch('m1', null, onChange, onError);
      await goOnline();
      emit('presence/m1', { c1: true });
      cancels.get('presence/m1')?.(error);

      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(onError).toHaveBeenCalledExactlyOnceWith(error);

      emit('.info/connected', false);
      await goOnline();
      expect(onChange).toHaveBeenLastCalledWith(null);
    });
  });

  describe('when leaving the match', () => {
    it('removes the entry and stops listening', async () => {
      const stop = connectToMatch('m1', null, onChange, onError);

      await goOnline();
      stop();

      expect(log).toContain('remove presence/m1/c1');
      expect(listeners.size).toBe(0);
    });

    it('never adds an entry the server had not confirmed yet', async () => {
      const stop = connectToMatch('m1', null, onChange, onError);

      emit('.info/connected', true);
      stop();
      await new Promise((resolve) => setTimeout(resolve));

      expect(log.filter((entry) => entry.startsWith('set'))).toEqual([]);
    });
  });
});
