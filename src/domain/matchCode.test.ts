import { describe, expect, it } from 'vitest';

import { generateMatchCode, isMatchCode, normalizeMatchCode } from './matchCode';

describe('generateMatchCode', () => {
  it('returns a valid code at both ends of the random source', () => {
    expect(generateMatchCode(() => 0)).toBe('AAAAAA');
    expect(generateMatchCode(() => 1 - Number.EPSILON)).toBe('999999');
  });

  it('draws each character on its own', () => {
    const draws = [0, 0.5, 0.999, 0, 0.5, 0.999];

    expect(generateMatchCode(() => draws.shift() ?? 0)).toBe('AS9AS9');
  });
});

describe('normalizeMatchCode', () => {
  it('capitalizes and drops spaces and hyphens', () => {
    expect(normalizeMatchCode(' k7m-2q x ')).toBe('K7M2QX');
  });
});

describe('isMatchCode', () => {
  it('accepts six letters and digits', () => {
    expect(isMatchCode('K7M2QX')).toBe(true);
  });

  it.each(['', 'K7M2Q', 'K7M2QXA'])('refuses the wrong length: "%s"', (text) => {
    expect(isMatchCode(text)).toBe(false);
  });

  it.each(['0', 'O', '1', 'I', 'L', 'k', '/', 'Ç'])('refuses the character %s', (character) => {
    expect(isMatchCode(`K7M2Q${character}`)).toBe(false);
  });
});
