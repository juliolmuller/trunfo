import { describe, expect, it } from 'vitest';

import { mergeSx } from './ui-extension';

describe('mergeSx', () => {
  describe('when multiple style objects are given', () => {
    it('keeps them in order and flattens nested arrays', () => {
      const first = { mt: 1 };
      const second = { mb: 2 };

      expect(mergeSx(first, [second, false])).toEqual([first, second, false]);
    });
  });

  describe('when nothing is given', () => {
    it('returns an empty list', () => {
      expect(mergeSx()).toEqual([]);
    });
  });
});
