import { describe, expect, it } from 'vitest';

import { handFromDoc, matchFromDoc, profileFromDoc, storedPhotoURL } from './converters';

const GOOGLE_PHOTO = 'https://lh3.googleusercontent.com/a/photo';

/**
 * A Google photo URL exactly `length` characters long.
 */
function googlePhotoOfLength(length: number): string {
  const prefix = 'https://lh3.googleusercontent.com/';

  return prefix + 'a'.repeat(length - prefix.length);
}

describe('storedPhotoURL', () => {
  it('keeps a photo from Google', () => {
    expect(storedPhotoURL(GOOGLE_PHOTO)).toBe(GOOGLE_PHOTO);
  });

  it('keeps a Google photo URL of 2048 characters', () => {
    const url = googlePhotoOfLength(2048);

    expect(storedPhotoURL(url)).toBe(url);
  });

  it('drops a Google photo URL longer than 2048 characters', () => {
    expect(storedPhotoURL(googlePhotoOfLength(2049))).toBeNull();
  });

  it('drops a missing or empty photo', () => {
    expect(storedPhotoURL(null)).toBeNull();
    expect(storedPhotoURL('')).toBeNull();
  });

  it('drops a Google photo served over plain HTTP', () => {
    expect(storedPhotoURL('http://lh3.googleusercontent.com/a/photo')).toBeNull();
  });

  it('drops a host that only looks like Google', () => {
    expect(storedPhotoURL('https://lh3.googleusercontent.com.tracker.example/a')).toBeNull();
    expect(storedPhotoURL('https://googleusercontent.com.example/a')).toBeNull();
  });

  it('drops a photo from another host', () => {
    expect(storedPhotoURL('https://tracker.example/pixel.png')).toBeNull();
  });

  it('keeps a generated avatar', () => {
    const url = 'https://api.dicebear.com/10.x/thumbs/svg?seed=abc';

    expect(storedPhotoURL(url)).toBe(url);
  });
});

describe('handFromDoc', () => {
  it('reads the trump color', () => {
    expect(handFromDoc('h0', { trumpColor: 'yellow' }).trumpColor).toBe('yellow');
  });

  it('has none for a hand stored before it existed, or with an unknown color', () => {
    expect(handFromDoc('h0', {}).trumpColor).toBeNull();
    expect(handFromDoc('h0', { trumpColor: 'orange' }).trumpColor).toBeNull();
  });
});

describe('profileFromDoc', () => {
  it('reads the name and photo', () => {
    expect(profileFromDoc({ name: ' Ana ', photoURL: GOOGLE_PHOTO })).toEqual({
      name: 'Ana',
      photoURL: GOOGLE_PHOTO,
    });
  });

  it('drops a photo from another host', () => {
    expect(profileFromDoc({ name: 'Ana', photoURL: 'https://tracker.example/a.png' })).toEqual({
      name: 'Ana',
      photoURL: null,
    });
  });

  describe('without a usable name', () => {
    it('returns null', () => {
      expect(profileFromDoc(undefined)).toBeNull();
      expect(profileFromDoc({ name: '  ', photoURL: null })).toBeNull();
    });
  });
});

describe('matchFromDoc', () => {
  it('keeps a stored player photo from Google', () => {
    const match = matchFromDoc('match-1', {
      players: { p1: { kind: 'user', name: 'Ana', userId: 'u1', photoURL: GOOGLE_PHOTO } },
      activePlayerIds: ['p1'],
    });

    expect(match.players[0]?.photoURL).toBe(GOOGLE_PHOTO);
  });

  it('drops a stored player photo from another host', () => {
    const match = matchFromDoc('match-1', {
      players: {
        p1: { kind: 'user', name: 'Ana', userId: 'u1', photoURL: 'https://tracker.example/a.png' },
      },
      activePlayerIds: ['p1'],
    });

    expect(match.players[0]?.photoURL).toBeNull();
  });

  describe('settings', () => {
    it('reads the zero bid points', () => {
      const match = matchFromDoc('match-1', {
        settings: { zeroBidScores: true, zeroBidPoints: -15 },
      });

      expect(match.settings).toMatchObject({ zeroBidScores: true, zeroBidPoints: -15 });
    });

    it('falls back to the default points when the stored ones are invalid', () => {
      const match = matchFromDoc('match-1', { settings: { zeroBidPoints: 7 } });

      expect(match.settings.zeroBidPoints).toBe(5);
    });
  });
});
