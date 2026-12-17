const LOCALE = 'pt-BR';

const signed = new Intl.NumberFormat(LOCALE, { signDisplay: 'exceptZero' });
const plain = new Intl.NumberFormat(LOCALE);
const dateTime = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long' });
const pluralRules = new Intl.PluralRules(LOCALE);

/**
 * A score with its sign, so it never depends on color alone: `+30`, `-20`, `0`.
 */
export function formatScore(score: number): string {
  // A true minus sign is as wide as the plus sign, so columns of scores line up.
  return signed.format(score).replace('-', '\u2212');
}

export function formatNumber(value: number): string {
  return plain.format(value);
}

export function formatDateTime(value: Date): string {
  return dateTime.format(value);
}

export function formatDate(value: Date): string {
  return date.format(value);
}

export function pluralCategory(count: number): Intl.LDMLPluralRule {
  return pluralRules.select(count);
}
