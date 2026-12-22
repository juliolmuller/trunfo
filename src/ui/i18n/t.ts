import { pluralCategory } from './format';
import { ptBR } from './pt-BR';

export type MessageKey = keyof typeof ptBR;

type PluralBase<K> = K extends `${infer Base}_one` ? Base : never;
export type PluralKey = PluralBase<MessageKey>;

type Vars = Record<string, number | string>;

function interpolate(message: string, vars: Vars = {}): string {
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/**
 * The pt-BR text for a message key, with `{placeholders}` filled in.
 */
export function t(key: MessageKey, vars?: Vars): string {
  return interpolate(ptBR[key], vars);
}

/**
 * Like `t`, picking the `_one` or `_other` form for `count`, which is also
 * available as `{count}`.
 */
export function tp(key: PluralKey, count: number, vars?: Vars): string {
  const form = pluralCategory(count) === 'one' ? 'one' : 'other';

  return t(`${key}_${form}` as MessageKey, { count, ...vars });
}
