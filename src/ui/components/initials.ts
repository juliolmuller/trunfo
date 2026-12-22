/**
 * The initials shown for someone without a photo: the first letter of their
 * first and last names, or a single letter for a single name. Words without
 * letters or digits, such as an emoji, count only when there is nothing else.
 */
export function initials(name: string): string {
  const words = name.normalize('NFC').trim().split(/\s+/);
  const letters = words.map((word) => /[\p{L}\p{N}]/u.exec(word)?.[0]).filter((found) => !!found);
  const shown =
    letters.length > 1 ? [letters[0], letters.at(-1)] : [letters[0] ?? [...(words[0] ?? '')][0]];

  return shown.join('').toLocaleUpperCase('pt-BR');
}
