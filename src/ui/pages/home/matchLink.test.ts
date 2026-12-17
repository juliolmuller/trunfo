import { describe, expect, it } from 'vitest';

import { parseMatchLink } from './matchLink';

describe('parseMatchLink', () => {
  it('reads the id from a match link', () => {
    expect(parseMatchLink('https://trunfo.app/matches/AbC123xyz')).toBe('AbC123xyz');
  });

  it('ignores a query or a trailing slash', () => {
    expect(parseMatchLink('https://trunfo.app/matches/AbC123xyz/?tab=history')).toBe('AbC123xyz');
  });

  it('accepts a bare id', () => {
    expect(parseMatchLink('  AbC123xyz ')).toBe('AbC123xyz');
  });

  describe('with something else', () => {
    it('returns null for another link', () => {
      expect(parseMatchLink('https://example.com/whatever')).toBeNull();
    });

    it('returns null for a short word', () => {
      expect(parseMatchLink('oi')).toBeNull();
    });
  });
});
