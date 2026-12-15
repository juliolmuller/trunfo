import { genString } from './data-gen';

export function generateKey(): string {
  const ID_SIZE = 6;
  const randomString = genString(ID_SIZE).toUpperCase();

  // Avoid letter "O" in the key to avoid it to be confused with number "0"
  if (randomString.includes('O')) {
    return generateKey();
  }

  return randomString;
}

export function generateAvatar(name: string): string {
  const url = new URL('https://api.dicebear.com/8.x/initials/svg');

  url.searchParams.append('seed', decodeURI(name));
  url.searchParams.append('backgroundColor', '777777');
  url.searchParams.append('fontWeight', '700');

  return url.toString();
}

export function calculateStandardScore(
  bid: number,
  tricksWon: number,
  zeroBidScores = false,
): number {
  if (bid === tricksWon) {
    return zeroBidScores && bid === 0 ? 5 : bid * 10;
  }

  return Math.abs(bid - tricksWon) * -10;
}

export function calculateSimplifiedScore(
  bid: number,
  tricksWon: number,
  zeroBidScores = false,
): number {
  if (bid !== tricksWon) {
    return -10;
  }

  if (zeroBidScores && bid === 0) {
    return 5;
  }

  return bid === 0 ? 0 : 10;
}
