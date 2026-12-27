import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useLowBattery } from './useLowBattery';

function setBattery(level: number, charging = false) {
  const battery = Object.assign(new EventTarget(), { charging, level });

  vi.stubGlobal('navigator', { getBattery: () => Promise.resolve(battery) });

  return battery;
}

async function lowBattery() {
  const { result } = renderHook(() => useLowBattery());

  await act(async () => undefined);

  return result;
}

describe('useLowBattery', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    [0.24, true],
    [0.25, false],
    [1, false],
  ])('with a level of %d on battery, is %s', async (level, low) => {
    setBattery(level);

    expect((await lowBattery()).current).toBe(low);
  });

  it('is false while charging, however low the battery is', async () => {
    setBattery(0.05, true);

    expect((await lowBattery()).current).toBe(false);
  });

  it('follows the battery as it drains and charges', async () => {
    const battery = setBattery(0.25);
    const result = await lowBattery();

    act(() => {
      battery.level = 0.24;
      battery.dispatchEvent(new Event('levelchange'));
    });
    expect(result.current).toBe(true);

    act(() => {
      battery.charging = true;
      battery.dispatchEvent(new Event('chargingchange'));
    });
    expect(result.current).toBe(false);
  });

  it('is unknown in a browser that has no battery information', async () => {
    vi.stubGlobal('navigator', {});

    expect((await lowBattery()).current).toBeUndefined();
  });

  it('is unknown when the browser refuses to tell', async () => {
    vi.stubGlobal('navigator', { getBattery: () => Promise.reject(new Error('NotAllowed')) });

    expect((await lowBattery()).current).toBeUndefined();
  });
});
