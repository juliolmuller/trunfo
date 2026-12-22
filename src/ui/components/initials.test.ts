import { describe, expect, it } from 'vitest';

import { initials } from './initials';

describe('initials', () => {
  it('returns the first letters of the first and last names', () => {
    expect(initials('Vó Lurdes')).toBe('VL');
    expect(initials('João Pedro da Silva')).toBe('JS');
  });

  it('returns upper case letters, accents included', () => {
    expect(initials('érica ávila')).toBe('ÉÁ');
  });

  it('keeps an accent typed as a separate mark', () => {
    expect(initials('E\u0301rica')).toBe('É');
  });

  describe('with a single name', () => {
    it('returns one letter', () => {
      expect(initials('Claudete')).toBe('C');
    });
  });

  describe('with extra spaces', () => {
    it('ignores them', () => {
      expect(initials('  Tio   Zé ')).toBe('TZ');
    });
  });

  describe('with punctuation, numbers or emoji', () => {
    it('returns only letters and digits', () => {
      expect(initials('Ana (prima)')).toBe('AP');
      expect(initials('Tio 2')).toBe('T2');
      expect(initials('Bia 🎉')).toBe('B');
    });
  });

  describe('without letters or digits', () => {
    it('returns the first character', () => {
      expect(initials('🎉🎉')).toBe('🎉');
    });
  });

  describe('with an empty name', () => {
    it('returns nothing', () => {
      expect(initials('')).toBe('');
    });
  });
});
