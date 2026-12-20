import { describe, expect, it } from 'vitest';

import {
  AVATAR_API,
  avatarSeed,
  avatarURL,
  isAllowedPhotoURL,
  isValidProfileName,
  parseAvatarURL,
  profileName,
} from './profile';

describe('avatarURL', () => {
  it('points at the pinned DiceBear version, style and seed', () => {
    expect(avatarURL('thumbs', 'abc123')).toBe(`${AVATAR_API}/thumbs/svg?seed=abc123`);
  });

  describe('with a seed that is not only letters and digits', () => {
    it('throws', () => {
      expect(() => avatarURL('thumbs', 'a&b')).toThrow(RangeError);
      expect(() => avatarURL('thumbs', '')).toThrow(RangeError);
    });
  });
});

describe('avatarSeed', () => {
  it('returns ten letters or digits picked by `random`', () => {
    expect(avatarSeed(() => 0)).toBe('aaaaaaaaaa');
    expect(avatarSeed(() => 0.999)).toBe('9999999999');
  });

  it('makes a seed avatarURL accepts', () => {
    expect(() => avatarURL('lorelei', avatarSeed(Math.random))).not.toThrow();
  });
});

describe('parseAvatarURL', () => {
  it('returns the style and seed of a generated avatar', () => {
    expect(parseAvatarURL(avatarURL('pixel-art', 'xyz9'))).toEqual({
      style: 'pixel-art',
      seed: 'xyz9',
    });
  });

  it('returns null for a Google photo, no photo or an unknown style', () => {
    expect(parseAvatarURL('https://lh3.googleusercontent.com/a/photo')).toBeNull();
    expect(parseAvatarURL(null)).toBeNull();
    expect(parseAvatarURL(`${AVATAR_API}/avataaars/svg?seed=abc`)).toBeNull();
  });
});

describe('isAllowedPhotoURL', () => {
  it('accepts a Google profile photo', () => {
    expect(isAllowedPhotoURL('https://lh3.googleusercontent.com/a/photo')).toBe(true);
  });

  it('accepts a generated avatar', () => {
    expect(isAllowedPhotoURL(avatarURL('shapes', 'abc'))).toBe(true);
  });

  describe('with a generated avatar the app does not offer', () => {
    it('rejects another version, style or extra options', () => {
      expect(isAllowedPhotoURL('https://api.dicebear.com/9.x/thumbs/svg?seed=abc')).toBe(false);
      expect(isAllowedPhotoURL(`${AVATAR_API}/avataaars/svg?seed=abc`)).toBe(false);
      expect(isAllowedPhotoURL(`${AVATAR_API}/thumbs/svg?seed=abc&radius=50`)).toBe(false);
    });
  });

  it('rejects any other host', () => {
    expect(isAllowedPhotoURL('https://tracker.example/pixel.png')).toBe(false);
    expect(
      isAllowedPhotoURL('https://api.dicebear.com.tracker.example/10.x/thumbs/svg?seed=a'),
    ).toBe(false);
  });
});

describe('profileName', () => {
  it('trims the name', () => {
    expect(profileName('  Ana  ')).toBe('Ana');
  });

  it('cuts it to 40 characters', () => {
    expect(profileName('A'.repeat(45))).toHaveLength(40);
  });

  it('drops an emoji the cut would split in half', () => {
    expect(profileName(`${'A'.repeat(39)}😀`)).toBe('A'.repeat(39));
  });
});

describe('isValidProfileName', () => {
  it('accepts a name with letters', () => {
    expect(isValidProfileName('Ana')).toBe(true);
  });

  it('rejects a blank name', () => {
    expect(isValidProfileName('   ')).toBe(false);
  });
});
