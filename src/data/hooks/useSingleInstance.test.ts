import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Match, MatchStatus } from '~/domain/types';
import { buildMatch, buildPlayer } from '~/test/factories';

import { claimMatch } from '../instance';
import { forgetPlace } from '../instanceId';
import { useSingleInstance } from './useSingleInstance';

vi.mock('../firebase', () => ({ hasRealtimeDatabase: true }));
vi.mock('../instance', () => ({ claimMatch: vi.fn() }));
vi.mock('../instanceId', () => ({ forgetPlace: vi.fn() }));

const MATCH = buildMatch({
  id: 'm1',
  players: [buildPlayer({ id: 'ana', kind: 'user', seat: 1 })],
});
const leave = vi.fn();
let beTaken: () => void = () => undefined;
let beUsable: () => void = () => undefined;

beforeEach(() => {
  leave.mockClear();
  vi.mocked(claimMatch)
    .mockReset()
    .mockImplementation((_matchId, _userId, { onTaken, onUsable }) => {
      beTaken = onTaken;
      beUsable = onUsable;

      return leave;
    });
});

/**
 * Whether each claim made so far takes the match from the instance in use.
 */
const claims = (): boolean[] =>
  vi.mocked(claimMatch).mock.calls.map(([, , { takeOver }]) => takeOver);

function renderInstance(match: Match, userId: null | string) {
  return renderHook((props) => useSingleInstance(props.match, props.userId), {
    initialProps: { match, userId },
  });
}

describe('useSingleInstance', () => {
  it.each([
    ['a player', 'ana'],
    ['an owner who does not play', 'owner-uid'],
  ])('claims the match for %s', async (_, userId) => {
    const { result } = renderInstance(MATCH, userId);

    await waitFor(() => expect(claims()).toEqual([false]));
    expect(result.current.blocked).toBe(false);
  });

  it.each([
    ['a user who only follows it', MATCH, 'bia'],
    ['a signed-out visitor', MATCH, null],
    ['anyone once it is closed', { ...MATCH, status: MatchStatus.CLOSED }, 'ana'],
  ])('claims nothing for %s', async (_, match, userId) => {
    renderInstance(match, userId);
    // Long enough for the hook to load the module and claim, if it tried to.
    await act(async () => {
      await import('../instance');
      await new Promise((resolve) => setTimeout(resolve));
    });

    expect(claimMatch).not.toHaveBeenCalled();
  });

  it('claims the match once who followed it joins', async () => {
    const { rerender } = renderInstance({ ...MATCH, players: [] }, 'ana');

    rerender({ match: MATCH, userId: 'ana' });

    await waitFor(() => expect(claims()).toEqual([false]));
  });

  it('is blocked by another instance until the takeover is confirmed', async () => {
    const { result } = renderInstance(MATCH, 'ana');

    await waitFor(() => expect(claims()).toEqual([false]));
    act(() => beTaken());
    expect(result.current.blocked).toBe(true);

    act(() => result.current.takeOver());
    await waitFor(() => expect(claims()).toEqual([false, true]));
    expect(result.current).toMatchObject({ blocked: true, takingOver: true });
    leave.mockClear();

    act(() => beUsable());
    expect(result.current).toMatchObject({ blocked: false, takingOver: false });
    // The claim just confirmed is still the one in use.
    expect(claims()).toEqual([false, true]);
    expect(leave).not.toHaveBeenCalled();
  });

  it('forgets the match when who was blocked goes away from it', async () => {
    const { unmount } = renderInstance(MATCH, 'ana');

    await waitFor(() => expect(claimMatch).toHaveBeenCalled());
    vi.mocked(forgetPlace).mockClear();
    act(() => beTaken());
    expect(forgetPlace).not.toHaveBeenCalled();
    unmount();

    expect(forgetPlace).toHaveBeenCalledExactlyOnceWith('m1/ana');
  });

  it('leaves the match with the page', async () => {
    const { unmount } = renderInstance(MATCH, 'ana');

    await waitFor(() => expect(claimMatch).toHaveBeenCalled());
    unmount();

    expect(leave).toHaveBeenCalledTimes(1);
  });
});
