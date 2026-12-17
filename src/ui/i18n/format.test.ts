import { describe, expect, it } from 'vitest';

import { formatScore } from './format';

describe('formatScore', () => {
  it('shows a plus sign on positive scores', () => {
    expect(formatScore(30)).toBe('+30');
  });

  it('shows a true minus sign on negative scores', () => {
    expect(formatScore(-20)).toBe('−20');
  });

  it('shows zero without a sign', () => {
    expect(formatScore(0)).toBe('0');
  });

  it('groups thousands the Brazilian way', () => {
    expect(formatScore(1200)).toBe('+1.200');
  });
});
