import { describe, expect, it, vi } from 'vitest';

import { genString } from './data-gen';
import {
  calculateSimplifiedScore,
  calculateStandardScore,
  generateAvatar,
  generateKey,
} from './match-utils';

vi.mock('./data-gen', () => ({
  genString: vi.fn(),
}));

const genStringMock = vi.mocked(genString);

describe('generateKey', () => {
  describe('when the random characters do not contain the letter O', () => {
    it('returns a six-character uppercase key', () => {
      genStringMock.mockReturnValue('ab12cd');

      expect(generateKey()).toBe('AB12CD');
      expect(genStringMock).toHaveBeenCalledWith(6);
    });
  });

  describe('when the random characters contain the letter O', () => {
    it('generates a new key so O is never confused with zero', () => {
      genStringMock.mockReturnValueOnce('o12abc');
      genStringMock.mockReturnValueOnce('x987zy');

      expect(generateKey()).toBe('X987ZY');
      expect(genStringMock).toHaveBeenCalledTimes(2);
    });
  });
});

describe('generateAvatar', () => {
  describe('when the name contains spaces', () => {
    it('seeds DiceBear with the full name', () => {
      const url = new URL(generateAvatar('Julio Muller'));

      expect(url.origin + url.pathname).toBe('https://api.dicebear.com/8.x/initials/svg');
      expect(url.searchParams.get('seed')).toBe('Julio Muller');
      expect(url.searchParams.get('backgroundColor')).toBe('777777');
      expect(url.searchParams.get('fontWeight')).toBe('700');
    });
  });

  describe('when the name contains accented characters', () => {
    it('preserves the characters in the seed', () => {
      const url = new URL(generateAvatar('Júlio Müller'));

      expect(url.searchParams.get('seed')).toBe('Júlio Müller');
    });
  });
});

describe('calculateStandardScore', () => {
  describe('when the bid matches the tricks won', () => {
    it('scores 10 points per trick', () => {
      expect(calculateStandardScore(3, 3)).toBe(30);
      expect(calculateStandardScore(1, 1)).toBe(10);
    });

    it('scores zero for a correct zero bid when zero-bid scoring is disabled', () => {
      expect(calculateStandardScore(0, 0, false)).toBe(0);
    });

    it('scores 5 points for a correct zero bid when zero-bid scoring is enabled', () => {
      expect(calculateStandardScore(0, 0, true)).toBe(5);
    });
  });

  describe('when the bid does not match the tricks won', () => {
    it('loses 10 points per missing or extra trick', () => {
      expect(calculateStandardScore(3, 1)).toBe(-20);
      expect(calculateStandardScore(1, 4)).toBe(-30);
    });

    it('ignores the zero-bid scoring setting', () => {
      expect(calculateStandardScore(0, 2, true)).toBe(-20);
    });
  });
});

describe('calculateSimplifiedScore', () => {
  describe('when the bid matches the tricks won', () => {
    it('scores 10 points', () => {
      expect(calculateSimplifiedScore(2, 2)).toBe(10);
      expect(calculateSimplifiedScore(5, 5, true)).toBe(10);
    });

    it('scores zero for a correct zero bid when zero-bid scoring is disabled', () => {
      expect(calculateSimplifiedScore(0, 0, false)).toBe(0);
    });

    it('scores 5 points for a correct zero bid when zero-bid scoring is enabled', () => {
      expect(calculateSimplifiedScore(0, 0, true)).toBe(5);
    });
  });

  describe('when the bid does not match the tricks won', () => {
    it('always loses 10 points, regardless of the difference', () => {
      expect(calculateSimplifiedScore(2, 1)).toBe(-10);
      expect(calculateSimplifiedScore(0, 5)).toBe(-10);
      expect(calculateSimplifiedScore(0, 1, true)).toBe(-10);
    });
  });
});
