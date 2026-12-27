const LOCALE = 'pt-BR';

const signed = new Intl.NumberFormat(LOCALE, { signDisplay: 'exceptZero' });
const plain = new Intl.NumberFormat(LOCALE);
const percent = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0, style: 'percent' });
const average = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const dateTime = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long' });
const list = new Intl.ListFormat(LOCALE, { type: 'conjunction' });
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

/**
 * A mean of scores, signed like them: `+7,5`.
 */
export function formatAverageScore(value: number): string {
  return average.format(value).replace('-', '\u2212');
}

/**
 * A share from 0 to 1 as a whole percentage: `63%`.
 */
export function formatPercent(share: number): string {
  return percent.format(share);
}

export function formatDateTime(value: Date): string {
  return dateTime.format(value);
}

export function formatDate(value: Date): string {
  return date.format(value);
}

/**
 * Names in a sentence: `João, Maria e José`.
 */
export function formatList(items: readonly string[]): string {
  return list.format(items);
}

export function pluralCategory(count: number): Intl.LDMLPluralRule {
  return pluralRules.select(count);
}
