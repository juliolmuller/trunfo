import { DECK_COLORS, type DeckColor } from './types';

/**
 * The trump color of a hand
 * (docs/decisions.md#d45-the-owner-may-set-the-trump-color-of-a-hand).
 */

export function isDeckColor(value: unknown): value is DeckColor {
  return (DECK_COLORS as readonly unknown[]).includes(value);
}

/**
 * A color of the deck drawn with `random`, a source of numbers from 0 up to,
 * not including, 1. Each color is as likely as the others.
 */
export function drawTrumpColor(random: () => number): DeckColor {
  return DECK_COLORS[Math.floor(random() * DECK_COLORS.length)] as DeckColor;
}
