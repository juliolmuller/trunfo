import { describe, expect, it } from 'vitest';

import { drawTrumpColor, isDeckColor } from './trumpColor';

describe('isDeckColor', () => {
  it('accepts the four colors of the deck', () => {
    expect(['red', 'green', 'yellow', 'blue'].every(isDeckColor)).toBe(true);
  });

  it('refuses anything else', () => {
    expect(['orange', '', null, undefined, 0].some(isDeckColor)).toBe(false);
  });
});

describe('drawTrumpColor', () => {
  it('gives each color the same share of the draws', () => {
    const draws = [0, 0.249, 0.25, 0.499, 0.5, 0.749, 0.75, 0.999];

    expect(draws.map((value) => drawTrumpColor(() => value))).toEqual([
      'red',
      'red',
      'green',
      'green',
      'yellow',
      'yellow',
      'blue',
      'blue',
    ]);
  });
});
