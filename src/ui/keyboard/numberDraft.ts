/**
 * How long after a digit the next one still joins it, as in `1` `0` for 10.
 * After that, it starts another number.
 */
export const DIGIT_WINDOW_MS = 1500;

/**
 * The numbers that exist where one is entered, and which of them can be picked.
 */
export interface NumberRange {
  /**
   * Values that can be picked. Defaults to every value from `min` to `max`.
   */
  allowed?: readonly number[];
  max: number;
  min: number;
}

export type NumberProblem = 'empty' | 'notAllowed' | 'tooHigh' | 'tooLow';

/**
 * A number being typed.
 */
export interface NumberDraft {
  /**
   * When the last digit was typed, in milliseconds.
   */
  at: number;
  /**
   * What was typed can't be picked, so nothing may be confirmed until it
   * changes, not even a value selected before it.
   */
  blocked: boolean;
  problem: null | NumberProblem;
  typed: string;
}

export interface NumberStep {
  draft: NumberDraft;
  /**
   * The new selection; `undefined` keeps the current one.
   */
  value?: null | number;
}

export const EMPTY_DRAFT: NumberDraft = { at: 0, blocked: false, problem: null, typed: '' };

function options({ allowed, max, min }: NumberRange): number[] {
  return Array.from({ length: max - min + 1 }, (_, index) => min + index).filter(
    (value) => !allowed || allowed.includes(value),
  );
}

/**
 * Whether another digit can still turn `value` into one that can be picked,
 * such as 1 into 10.
 */
function canGrow(value: number, range: NumberRange): boolean {
  return value > 0 && options(range).some((option) => Math.floor(option / 10) === value);
}

/**
 * The draft and the selection for a number typed so far, known to be at most
 * `max`.
 */
function settle(typed: string, at: number, range: NumberRange): NumberStep {
  const value = Number(typed);

  if (options(range).includes(value)) {
    return { draft: { at, blocked: false, problem: null, typed }, value };
  }

  const problem = canGrow(value, range) ? null : value < range.min ? 'tooLow' : 'notAllowed';

  return { draft: { at, blocked: true, problem, typed }, value: null };
}

/**
 * A digit joins the number being typed while it was typed just before and the
 * result exists; otherwise it starts another number. A number that only makes
 * sense with one more digit waits for it, however long it takes.
 */
export function typeDigit(
  draft: NumberDraft,
  digit: string,
  now: number,
  range: NumberRange,
): NumberStep {
  const waiting = draft.blocked && draft.problem === null;
  const joins = draft.typed !== '' && (waiting || now - draft.at <= DIGIT_WINDOW_MS);
  const joined = String(Number(joins ? draft.typed + digit : digit));
  const typed = Number(joined) <= range.max ? joined : digit;

  if (Number(typed) > range.max) {
    return { draft: { at: now, blocked: true, problem: 'tooHigh', typed: '' } };
  }

  return settle(typed, now, range);
}

/**
 * Erases the last digit typed, or the whole selection when it wasn't typed.
 */
export function eraseDigit(draft: NumberDraft, now: number, range: NumberRange): NumberStep {
  const typed = draft.typed.slice(0, -1);

  return typed === '' ? { draft: EMPTY_DRAFT, value: null } : settle(typed, now, range);
}

/**
 * The next value that can be picked in a direction, or the same one at the end.
 * With nothing selected, either direction starts at the lowest.
 */
export function stepValue(
  value: null | number,
  direction: -1 | 1,
  range: NumberRange,
): null | number {
  const values = options(range);

  if (value === null) {
    return values[0] ?? null;
  }

  return (
    (direction > 0
      ? values.find((option) => option > value)
      : values.findLast((option) => option < value)) ?? value
  );
}

export function firstValue(range: NumberRange): null | number {
  return options(range)[0] ?? null;
}

export function lastValue(range: NumberRange): null | number {
  return options(range).at(-1) ?? null;
}

/**
 * Why `value` can't be confirmed now, or `null` when it can.
 */
export function confirmProblem(
  draft: NumberDraft,
  value: null | number,
  range: NumberRange,
): null | NumberProblem {
  if (draft.blocked) {
    return draft.problem ?? 'notAllowed';
  }

  if (value === null) {
    return 'empty';
  }

  return options(range).includes(value) ? null : 'notAllowed';
}
