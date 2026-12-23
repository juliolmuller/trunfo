import { describe, expect, it } from 'vitest';

import {
  confirmProblem,
  DIGIT_WINDOW_MS,
  EMPTY_DRAFT,
  eraseDigit,
  type NumberRange,
  type NumberStep,
  stepValue,
  typeDigit,
} from './numberDraft';

const upTo = (max: number, allowed?: number[]): NumberRange => ({ min: 0, max, allowed });

function type(digits: string, range: NumberRange, gap = 100): NumberStep {
  let step: NumberStep = { draft: EMPTY_DRAFT, value: null };

  [...digits].forEach((digit, index) => {
    step = { value: step.value, ...typeDigit(step.draft, digit, 1000 + index * gap, range) };
  });

  return step;
}

describe('typeDigit', () => {
  it('selects a single digit right away', () => {
    expect(type('1', upTo(12)).value).toBe(1);
  });

  it('joins two digits into a number that exists', () => {
    expect(type('10', upTo(12)).value).toBe(10);
    expect(type('40', upTo(40)).value).toBe(40);
  });

  it('starts another number when the joined one does not exist', () => {
    expect(type('10', upTo(8)).value).toBe(0);
    expect(type('123', upTo(12)).value).toBe(3);
  });

  it('starts another number after a pause', () => {
    expect(type('10', upTo(12), DIGIT_WINDOW_MS + 1).value).toBe(0);
  });

  it('ignores a leading zero', () => {
    expect(type('07', upTo(12))).toMatchObject({ value: 7, draft: { typed: '7' } });
  });

  describe('when the number is above the maximum', () => {
    it('keeps the selection and blocks confirming it', () => {
      const step = typeDigit(EMPTY_DRAFT, '9', 0, upTo(8));

      expect(step.value).toBeUndefined();
      expect(confirmProblem(step.draft, 3, upTo(8))).toBe('tooHigh');
    });
  });

  describe('when the number is below the minimum', () => {
    it('says so', () => {
      expect(type('0', { min: 1, max: 5 }).draft.problem).toBe('tooLow');
    });
  });

  describe('when the digit is not allowed but starts a number that is', () => {
    const range = upTo(12, [0, 10]);

    it('selects nothing and waits for the next digit', () => {
      expect(type('1', range)).toMatchObject({ value: null, draft: { problem: null, typed: '1' } });
    });

    it('waits however long it takes', () => {
      expect(type('10', range, DIGIT_WINDOW_MS * 10).value).toBe(10);
    });

    it('can not be confirmed', () => {
      expect(confirmProblem(type('1', range).draft, null, range)).toBe('notAllowed');
    });
  });

  describe('when the number is not allowed', () => {
    it('selects nothing and says so', () => {
      expect(type('2', upTo(3, [0, 1, 3]))).toMatchObject({
        value: null,
        draft: { problem: 'notAllowed' },
      });
    });
  });
});

describe('eraseDigit', () => {
  it('goes back to the number without the last digit', () => {
    expect(eraseDigit(type('10', upTo(12)).draft, 0, upTo(12)).value).toBe(1);
  });

  it('clears the selection when nothing is left', () => {
    expect(eraseDigit(type('1', upTo(12)).draft, 0, upTo(12)).value).toBeNull();
    expect(eraseDigit(EMPTY_DRAFT, 0, upTo(12)).value).toBeNull();
  });
});

describe('stepValue', () => {
  it('skips values that are not allowed', () => {
    expect(stepValue(0, 1, upTo(3, [0, 2, 3]))).toBe(2);
    expect(stepValue(2, -1, upTo(3, [0, 2, 3]))).toBe(0);
  });

  it('stays at the ends', () => {
    expect(stepValue(3, 1, upTo(3))).toBe(3);
    expect(stepValue(0, -1, upTo(3))).toBe(0);
  });

  it('starts at the lowest value with nothing selected', () => {
    expect(stepValue(null, 1, upTo(3, [1, 2]))).toBe(1);
    expect(stepValue(null, -1, upTo(3, [1, 2]))).toBe(1);
  });

  it('has nothing to pick when no value is allowed', () => {
    expect(stepValue(null, 1, upTo(3, []))).toBeNull();
  });
});

describe('confirmProblem', () => {
  it('asks for a number when none is selected', () => {
    expect(confirmProblem(EMPTY_DRAFT, null, upTo(3))).toBe('empty');
  });

  it('refuses a value that is no longer allowed', () => {
    expect(confirmProblem(EMPTY_DRAFT, 1, upTo(3, [0, 2]))).toBe('notAllowed');
  });

  it('accepts an allowed value', () => {
    expect(confirmProblem(EMPTY_DRAFT, 2, upTo(3))).toBeNull();
  });
});
