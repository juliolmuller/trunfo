import { describe, expect, it } from 'vitest';

import { matchFromDoc, storedPhotoURL } from './converters';

describe('storedPhotoURL', () => {
  it('keeps a photo from Google', () => {
    const url = 'https://lh3.googleusercontent.com/a/photo';

    expect(storedPhotoURL(url)).toBe(url);
  });

  it('drops a photo from another host', () => {
    expect(storedPhotoURL('https://tracker.example/pixel.png')).toBeNull();
  });
});

describe('matchFromDoc', () => {
  it('drops a stored player photo from another host', () => {
    const match = matchFromDoc('match-1', {
      players: {
        p1: { kind: 'user', name: 'Ana', userId: 'u1', photoURL: 'https://tracker.example/a.png' },
      },
      activePlayerIds: ['p1'],
    });

    expect(match.players[0]?.photoURL).toBeNull();
  });
});
