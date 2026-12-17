import { describe, expect, it } from 'vitest';

import { t, tp } from './t';

describe('t', () => {
  it('fills in placeholders', () => {
    expect(t('bidding.turnOf', { name: 'Ana' })).toBe('Vez de Ana');
  });

  it('leaves unknown placeholders as they are', () => {
    expect(t('bidding.turnOf')).toBe('Vez de {name}');
  });
});

describe('tp', () => {
  it('uses the singular form for one', () => {
    expect(tp('match.cardsPerHand', 1)).toBe('1 carta');
  });

  it('uses the plural form for more than one', () => {
    expect(tp('match.cardsPerHand', 3)).toBe('3 cartas');
  });
});
