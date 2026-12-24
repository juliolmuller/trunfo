import { useDevicePreference } from './useDevicePreference';

/**
 * Whether the scoreboard of this device ranks the players who left too (D13).
 */
export function useIncludeInactive(): [value: boolean, setValue: (value: boolean) => void] {
  return useDevicePreference('trunfo.scoreboard.includeInactive', false);
}
