import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type PresenceEntry } from '~/domain/presence';
import { type Match } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';

import { connectToMatch } from '../presence';
import { useConnected } from './useConnected';

vi.mock('../firebase', () => ({ hasRealtimeDatabase: true }));
vi.mock('../presence', () => ({ connectToMatch: vi.fn() }));

const MATCH = buildMatch({
  id: 'm1',
  players: [buildPlayer({ id: 'ana', kind: 'user', seat: 1 })],
});
const disconnect = vi.fn();
let emit: (entries: null | PresenceEntry[]) => void = () => undefined;

beforeEach(() => {
  disconnect.mockClear();
  vi.mocked(connectToMatch)
    .mockReset()
    .mockImplementation((_matchId, _playerId, onChange) => {
      emit = onChange;

      return disconnect;
    });
});

const connectedAs = (): unknown[] =>
  vi.mocked(connectToMatch).mock.calls.map(([matchId, playerId]) => [matchId, playerId]);

describe('useConnected', () => {
  it('counts who is connected, as they come and go', async () => {
    const { result } = renderHook(() => useConnected(MATCH, 'ana'));

    await waitFor(() => expect(connectedAs()).toEqual([['m1', 'ana']]));
    expect(result.current).toBeNull();

    act(() => emit(['ana', null]));
    expect(result.current).toEqual({ players: 1, spectators: 1 });

    act(() => emit(null));
    expect(result.current).toBeNull();
  });

  it.each([
    ['a user who does not play', 'bia'],
    ['a signed-out visitor', null],
  ])('connects %s as a spectator', async (_, userId) => {
    renderHook(() => useConnected(MATCH, userId));

    await waitFor(() => expect(connectedAs()).toEqual([['m1', null]]));
  });

  it.each([
    ['match', undefined, 'ana'],
    ['sign-in', MATCH, undefined],
  ])('waits for the %s', async (_, match, userId) => {
    renderHook(() => useConnected(match, userId));
    // Long enough for the hook to load the module and connect, if it tried to.
    await act(async () => {
      await import('../presence');
      await new Promise((resolve) => setTimeout(resolve));
    });

    expect(connectToMatch).not.toHaveBeenCalled();
  });

  it('connects again as a player once a spectator joins the match', async () => {
    const { rerender } = renderHook(({ match }) => useConnected(match, 'ana'), {
      initialProps: { match: { ...MATCH, players: [] } as Match },
    });

    await waitFor(() => expect(connectToMatch).toHaveBeenCalledTimes(1));
    rerender({ match: MATCH });

    await waitFor(() =>
      expect(connectedAs()).toEqual([
        ['m1', null],
        ['m1', 'ana'],
      ]),
    );
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('starts from the last count when the person comes back to the match', async () => {
    const { unmount } = renderHook(() => useConnected(MATCH, 'ana'));

    await waitFor(() => expect(connectToMatch).toHaveBeenCalled());
    act(() => emit(['ana', null]));
    unmount();

    const { result } = renderHook(() => useConnected(MATCH, 'ana'));

    expect(result.current).toEqual({ players: 1, spectators: 1 });
  });

  it('leaves the match with the page', async () => {
    const { unmount } = renderHook(() => useConnected(MATCH, 'ana'));

    await waitFor(() => expect(connectToMatch).toHaveBeenCalled());
    unmount();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
