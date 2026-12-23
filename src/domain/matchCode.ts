/**
 * The code that opens a match while it is accepting players
 * (docs/decisions.md#d26-a-match-has-a-code-to-join-it). Kept in step with
 * `isMatchCode` in firebase/firestore.rules.
 */

export const MATCH_CODE_LENGTH = 6;

/**
 * Capital letters and digits, without the ones easily mistaken for each other
 * when read aloud or off a screen: `0` and `O`, `1`, `I` and `L`.
 */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * A code made from `random`, a source of numbers from 0 up to, not including,
 * 1.
 */
export function generateMatchCode(random: () => number): string {
  return Array.from({ length: MATCH_CODE_LENGTH }, () =>
    ALPHABET.charAt(Math.floor(random() * ALPHABET.length)),
  ).join('');
}

/**
 * What a person typed or pasted, as codes are stored: in capitals, without the
 * spaces or hyphens they may have put in.
 */
export function normalizeMatchCode(text: string): string {
  return text.replaceAll(/[\s-]/g, '').toUpperCase();
}

export function isMatchCode(text: string): boolean {
  return (
    text.length === MATCH_CODE_LENGTH
    && [...text].every((character) => ALPHABET.includes(character))
  );
}
