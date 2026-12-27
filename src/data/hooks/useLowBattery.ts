import { useEffect, useState } from 'react';

/**
 * Below this share of its charge, a battery is low.
 */
const LOW_LEVEL = 0.25;

/**
 * The part of the Battery Status API used here. TypeScript leaves it out, since
 * only Chromium browsers have it: not Safari, so no iPhone, nor Firefox.
 */
interface BatteryManager extends EventTarget {
  readonly charging: boolean;
  readonly level: number;
}

/**
 * Whether this device runs on a low battery, not charging. `undefined` until
 * that is known, which in a browser that doesn't tell is always.
 */
export function useLowBattery(): boolean | undefined {
  const [low, setLow] = useState<boolean>();

  useEffect(() => {
    const listening = new AbortController();
    const { signal } = listening;

    const follow = async (): Promise<void> => {
      const { getBattery } = navigator as {
        getBattery?: () => Promise<BatteryManager>;
      } & Navigator;
      const battery = await getBattery?.call(navigator);

      if (!battery || signal.aborted) {
        return;
      }

      const update = (): void => setLow(!battery.charging && battery.level < LOW_LEVEL);

      battery.addEventListener('levelchange', update, { signal });
      battery.addEventListener('chargingchange', update, { signal });
      update();
    };

    // The browser may refuse to tell, which is the same as not being able to.
    follow().catch(() => undefined);

    return () => listening.abort();
  }, []);

  return low;
}
