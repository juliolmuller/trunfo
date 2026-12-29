import {
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

import { isCombination, isCtrlEnter, isPressedWithEnter, useKeyTarget } from './KeyboardProvider';
import {
  confirmProblem,
  EMPTY_DRAFT,
  eraseDigit,
  firstValue,
  lastValue,
  type NumberDraft,
  type NumberRange,
  type NumberStep,
  stepValue,
  typeDigit,
} from './numberDraft';

/**
 * How long Enter waits before confirming something the person didn't choose
 * themselves, so a second tap meant for the last screen doesn't act on the next
 * one.
 */
export const ENTER_GUARD_MS = 1000;

const ARROWS: Record<string, -1 | 1> = {
  ArrowDown: -1,
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: 1,
};

type KeyPress = Pick<
  KeyboardEvent,
  'altKey' | 'ctrlKey' | 'key' | 'metaKey' | 'repeat' | 'shiftKey'
>;

export interface NumberKeysOptions {
  /**
   * Whether confirming moves the match on, which takes Ctrl + Enter instead of
   * Enter.
   */
  confirmsWithCtrl?: boolean;
  /**
   * What was typed before the entry was on the screen.
   */
  initialDraft?: NumberDraft;
  onChange: (value: null | number) => void;
  onConfirm: () => void;
  /**
   * Hears each digit typed while the last number is being saved.
   */
  onHold?: (digit: string) => void;
  range: NumberRange;
  saving?: boolean;
  /**
   * Whether to drop the keys for now.
   */
  shouldDrop?: () => boolean;
  value: null | number;
}

export interface NumberKeys {
  /**
   * Whether the selection can be confirmed.
   */
  canConfirm: boolean;
  draft: NumberDraft;
  /**
   * Goes on the element that holds the controls. It must be focusable, so Enter
   * confirms the number instead of pressing a button used before.
   */
  groupRef: RefObject<HTMLDivElement | null>;
  onKeyDown: (event: ReactKeyboardEvent) => void;
  /**
   * Selects a value by hand, dropping what was being typed.
   */
  pick: (value: number) => void;
  range: NumberRange;
  value: null | number;
}

/**
 * Enters a number with digits, arrows, Home, End, Backspace and Enter (with
 * Ctrl, if `confirmsWithCtrl`). With the focus inside the group it always
 * works; anywhere else on the page, while the keyboard shortcuts are on.
 */
export function useNumberKeys({
  confirmsWithCtrl = false,
  initialDraft = EMPTY_DRAFT,
  onChange,
  onConfirm,
  onHold,
  range,
  saving = false,
  shouldDrop,
  value,
}: NumberKeysOptions): NumberKeys {
  const groupRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(initialDraft);
  const chosen = useRef(initialDraft !== EMPTY_DRAFT);
  const shownAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const apply = (step: NumberStep): void => {
    const next = step.value === undefined ? value : step.value;

    chosen.current = true;
    setDraft(step.draft);

    if (next !== value) {
      onChange(next);
    }

    // The focus follows the selection, as in any radio group.
    const group = groupRef.current;
    const option =
      next === null ? null : group?.querySelector<HTMLElement>(`[data-value="${next}"]`);

    (option ?? group)?.focus();
  };

  const confirm = (): void => {
    const problem = confirmProblem(draft, value, range);

    if (problem) {
      setDraft({ ...draft, problem });
    } else if (chosen.current || Date.now() - shownAt.current >= ENTER_GUARD_MS) {
      onConfirm();
    }
  };

  const press = (event: KeyPress): boolean => {
    const { key, repeat } = event;
    const digit = /^\d$/.test(key);
    const moves = key in ARROWS || key === 'Home' || key === 'End';
    const confirms = confirmsWithCtrl
      ? isCtrlEnter(event)
      : key === 'Enter' && !isCombination(event);

    if ((isCombination(event) && !confirms) || (moves && event.shiftKey)) {
      return false;
    }

    // The entry stays with its player until the number is saved.
    if (saving && (key === 'PageDown' || key === 'PageUp')) {
      return true;
    }

    if (!digit && !moves && key !== 'Backspace' && !confirms) {
      return false;
    }

    if (shouldDrop?.()) {
      return true;
    }

    if (saving) {
      if (digit && !repeat) {
        onHold?.(key);
      }

      return true;
    }

    // Holding down a digit or Enter counts once.
    if ((digit || confirms) && repeat) {
      return true;
    }

    // With nothing to erase, not even a message about what was typed, Backspace
    // is left to whoever else wants it.
    if (key === 'Backspace' && draft.typed === '' && draft.problem === null && value === null) {
      return false;
    }

    const now = Date.now();

    if (digit) {
      apply(typeDigit(draft, key, now, range));
    } else if (key === 'Backspace') {
      apply(eraseDigit(draft, now, range));
    } else if (confirms) {
      confirm();
    } else {
      const direction = ARROWS[key];

      apply({
        draft: EMPTY_DRAFT,
        value: direction
          ? stepValue(value, direction, range)
          : key === 'Home'
            ? firstValue(range)
            : lastValue(range),
      });
    }

    return true;
  };

  useKeyTarget(groupRef, 'entry', press);

  return {
    canConfirm: confirmProblem(draft, value, range) === null,
    draft,
    groupRef,
    range,
    value,
    onKeyDown: (event) => {
      const onOption = event.target instanceof Element && event.target.closest('[data-value]');

      // Enter confirms from an option, but still presses any other button.
      if (event.key === 'Enter' && !onOption && isPressedWithEnter(event.target)) {
        return;
      }

      if (
        press({
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          key: event.key,
          metaKey: event.metaKey,
          repeat: event.repeat,
          shiftKey: event.shiftKey,
        })
      ) {
        event.preventDefault();
      }
    },
    pick: (next) => {
      chosen.current = true;
      setDraft(EMPTY_DRAFT);
      onChange(next);
    },
  };
}
