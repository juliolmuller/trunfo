import useMediaQuery from '@mui/material/useMediaQuery';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useDevicePreference } from '../components/useDevicePreference';

/**
 * Who hears a key first: the number being entered, then the main action of the
 * screen, then what is always there.
 */
const PRIORITIES = { entry: 0, action: 1, page: 2 } as const;

export type KeyPriority = keyof typeof PRIORITIES;

interface KeyTarget {
  element: RefObject<HTMLElement | null>;
  /**
   * Acts on the key and returns whether it was meant for this target.
   */
  handle: (event: KeyboardEvent) => boolean;
  priority: KeyPriority;
}

interface KeyboardApi {
  /**
   * Whether this device gets the hints: it has a mouse or a touchpad, so
   * probably a keyboard too, or a key or the switch was already used.
   */
  available: boolean;
  /**
   * Whether keys work wherever the focus is.
   */
  enabled: boolean;
  register: (target: KeyTarget) => () => void;
  setEnabled: (enabled: boolean) => void;
}

/**
 * Whether a key or the switch was used since the app opened. Kept between
 * pages, each with its own provider, so the next one has the hints too.
 */
let usedBefore = false;

const KeyboardContext = createContext<KeyboardApi>({
  available: false,
  enabled: false,
  register: () => () => undefined,
  setEnabled: () => undefined,
});

/**
 * Elements a person types in, or that find an option by typing.
 */
const TYPED_IN =
  'input, textarea, select, [contenteditable], [role="combobox"], [role="listbox"], [role="menu"]';

/**
 * Elements moved with the arrow keys, Home and End, drag handles included.
 */
const MOVED_WITH_ARROWS =
  '[aria-roledescription], [role="separator"], [role="slider"], [role="tab"]';

const PRESSED_WITH_ENTER = 'a[href], button, summary, [role="button"]';

function within(target: EventTarget | null, selector: string): boolean {
  return target instanceof Element && target.closest(selector) !== null;
}

/**
 * Whether Enter already presses what has the focus, such as a button.
 */
export function isPressedWithEnter(target: EventTarget | null): boolean {
  return within(target, PRESSED_WITH_ENTER);
}

/**
 * Combinations belong to the browser and the system.
 */
export function isCombination(event: {
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): boolean {
  return event.altKey || event.ctrlKey || event.metaKey;
}

/**
 * Whether these are the keys that move the match on: Enter with Ctrl, or with
 * Cmd on a Mac (docs/decisions.md, D53).
 */
export function isCtrlEnter(
  event: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'key' | 'metaKey' | 'shiftKey'>,
): boolean {
  return (
    event.key === 'Enter' && event.ctrlKey !== event.metaKey && !event.altKey && !event.shiftKey
  );
}

/**
 * Whether the element can be used now. MUI hides everything behind an open
 * dialog or menu from assistive technology, and so from the keyboard.
 */
function isReachable(element: HTMLElement | null): boolean {
  return element !== null && element.isConnected && !element.closest('[aria-hidden="true"]');
}

/**
 * Hears the keyboard on the whole page and gives each key to what is being done
 * on it, wherever the focus is (docs/decisions.md, D24).
 */
export function KeyboardProvider({ children }: { children: ReactNode }): ReactNode {
  const [enabled, storeEnabled] = useDevicePreference('trunfo.keyboard.shortcuts', true);
  const [used, setUsed] = useState(usedBefore);
  const pointer = useMediaQuery('(hover: hover) and (pointer: fine)', { noSsr: true });
  const targets = useRef(new Set<KeyTarget>());

  const markUsed = useCallback(() => {
    usedBefore = true;
    setUsed(true);
  }, []);

  // Whoever changes this has a keyboard, so they keep the hints.
  const setEnabled = useCallback(
    (next: boolean) => {
      storeEnabled(next);
      markUsed();
    },
    [markUsed, storeEnabled],
  );

  const register = useCallback((target: KeyTarget) => {
    targets.current.add(target);

    return () => {
      targets.current.delete(target);
    };
  }, []);

  const hear = useEffectEvent((event: KeyboardEvent) => {
    if (
      !enabled
      || event.defaultPrevented
      || event.isComposing
      || (isCombination(event) && !isCtrlEnter(event))
      || within(event.target, TYPED_IN)
      || (/^(?:Arrow|Home$|End$)/.test(event.key) && within(event.target, MOVED_WITH_ARROWS))
      || (event.key === 'Enter' && !isCtrlEnter(event) && isPressedWithEnter(event.target))
    ) {
      return;
    }

    const heard = [...targets.current]
      .filter(({ element }) => isReachable(element.current))
      .sort((a, b) => PRIORITIES[a.priority] - PRIORITIES[b.priority])
      .some((target) => target.handle(event));

    if (heard) {
      event.preventDefault();
      markUsed();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => hear(event);

    document.addEventListener('keydown', listener);

    return () => document.removeEventListener('keydown', listener);
  }, []);

  const api = useMemo(
    () => ({ available: pointer || used, enabled, register, setEnabled }),
    [enabled, pointer, register, setEnabled, used],
  );

  return <KeyboardContext value={api}>{children}</KeyboardContext>;
}

export function useKeyboard(): KeyboardApi {
  return useContext(KeyboardContext);
}

/**
 * Hears keys while `element` is on the screen and in reach.
 */
export function useKeyTarget(
  element: RefObject<HTMLElement | null>,
  priority: KeyPriority,
  handle: (event: KeyboardEvent) => boolean,
): void {
  const { register } = useKeyboard();
  const latest = useEffectEvent(handle);

  useEffect(
    () => register({ element, priority, handle: (event) => latest(event) }),
    [element, priority, register],
  );
}
