import { describe, expect, it, vi } from 'vitest';

import { genColor, genNumber, genString, getInitials } from './data-gen';

describe('genNumber', () => {
  describe('when Math.random returns the lowest possible value', () => {
    it('returns the lower bound', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0);

      expect(genNumber(3, 10)).toBe(3);
    });
  });

  describe('when Math.random returns a value close to 1', () => {
    it('returns the upper bound', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.999999);

      expect(genNumber(3, 10)).toBe(10);
    });
  });

  describe('when called without bounds', () => {
    it('uses 0 as the lower bound and 100 as the upper bound', () => {
      vi.spyOn(Math, 'random').mockReturnValueOnce(0);
      vi.spyOn(Math, 'random').mockReturnValueOnce(0.999999);

      expect(genNumber()).toBe(0);
      expect(genNumber()).toBe(100);
    });
  });

  describe('when called repeatedly', () => {
    it('always returns an integer inside the given bounds', () => {
      for (let i = 0; i < 100; i += 1) {
        const value = genNumber(-5, 5);

        expect(value).toBeGreaterThanOrEqual(-5);
        expect(value).toBeLessThanOrEqual(5);
        expect(Number.isInteger(value)).toBe(true);
      }
    });
  });
});

describe('genString', () => {
  describe('when a length is given', () => {
    it('returns exactly that many characters', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.123456789);

      expect(genString(6)).toHaveLength(6);
    });
  });

  describe('when a base is given', () => {
    it('only uses characters allowed by the base', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.123456789);

      expect(genString(8)).toMatch(/^[0-9a-z]{8}$/);
      expect(genString(4, 10)).toMatch(/^\d{4}$/);
    });
  });
});

describe('genColor', () => {
  describe('when the same text is used', () => {
    it('always produces the same hexadecimal color', () => {
      expect(genColor('trunfo')).toBe('#a0786f');
      expect(genColor('julio')).toBe('#678d0c');
      expect(genColor('julio')).toBe(genColor('julio'));
    });
  });

  describe('when different texts are used', () => {
    it('produces different colors', () => {
      expect(genColor('julio')).not.toBe(genColor('Random'));
    });
  });
});

describe('getInitials', () => {
  describe('when the name has multiple words', () => {
    it('uses the first letter of the first and last words', () => {
      expect(getInitials('Julio Muller')).toBe('JM');
      expect(getInitials('Ana Maria Braga')).toBe('AB');
    });
  });

  describe('when the name has a single word', () => {
    it('uses a single letter', () => {
      expect(getInitials('Madonna')).toBe('M');
    });
  });
});
