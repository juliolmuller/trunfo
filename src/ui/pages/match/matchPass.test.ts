import { afterEach, describe, expect, it } from 'vitest';

import { forgetMatchPass, keepMatchPass, matchPass, takeMatchPass } from './matchPass';

const open = (search: string): null | Response =>
  takeMatchPass({
    params: { matchId: 'm1' },
    request: new Request(`https://trunfo.example/matches/m1${search}`),
  });

afterEach(() => {
  forgetMatchPass('m1');
});

describe('takeMatchPass', () => {
  it('keeps the code of the address and opens the match without it', () => {
    const response = open('?pass=K7M2QX');

    expect(matchPass('m1')).toBe('K7M2QX');
    expect(response?.headers.get('Location')).toBe('/matches/m1');
    expect(response?.headers.get('X-Remix-Replace')).toBe('true');
  });

  it('keeps the rest of the address', () => {
    expect(open('?pass=K7M2QX&utm=qr')?.headers.get('Location')).toBe('/matches/m1?utm=qr');
  });

  it('takes something that is not a code out of the address, and does not keep it', () => {
    expect(open('?pass=nope')?.headers.get('Location')).toBe('/matches/m1');
    expect(matchPass('m1')).toBeNull();
  });

  it('opens an address without a code as it is', () => {
    expect(open('')).toBeNull();
    expect(matchPass('m1')).toBeNull();
  });
});

describe('matchPass', () => {
  it('is only of the match it came with', () => {
    keepMatchPass('m1', 'K7M2QX');

    expect(matchPass('m2')).toBeNull();
  });
});
