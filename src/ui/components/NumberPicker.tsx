import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { type ReactNode, useId } from 'react';

import { PlayingCard } from '../cards/PlayingCard';
import { type NumberKeys } from '../keyboard/useNumberKeys';
import { type Suit } from '../theme/theme';

export interface NumberPickerProps {
  /**
   * The number being entered: its range, its value and the keys that change it.
   */
  keys: NumberKeys;
  /**
   * Accessible name of the group, such as "Quantas rodadas você vai fazer?".
   */
  label: string;
  suit?: Suit;
}

/**
 * Picks a number by tapping a card or with the keyboard (`useNumberKeys`).
 * Large touch targets, a radio group for screen readers, and disallowed values
 * shown but not selectable, so the rule behind them stays visible.
 */
export function NumberPicker({ keys, label, suit = 'green' }: NumberPickerProps): ReactNode {
  const name = useId();
  const { range, value } = keys;
  const values = Array.from({ length: range.max - range.min + 1 }, (_, index) => range.min + index);
  const allowedSet = new Set(range.allowed ?? values);
  // The one option reached with Tab: the selected value while it can still be
  // picked, otherwise the first value that can.
  const tabStop =
    value !== null && allowedSet.has(value)
      ? value
      : (values.find((option) => allowedSet.has(option)) ?? null);

  return (
    <Box
      ref={keys.groupRef}
      role="radiogroup"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={keys.onKeyDown}
      sx={{
        outline: 'none',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))',
        gap: 1,
        py: 1,
      }}
    >
      {values.map((option) => {
        const selected = value === option;
        const blocked = !allowedSet.has(option);

        return (
          <ButtonBase
            key={option}
            data-value={option}
            role="radio"
            aria-checked={selected}
            aria-label={String(option)}
            name={name}
            disabled={blocked}
            onClick={() => keys.pick(option)}
            tabIndex={option === tabStop ? 0 : -1}
            sx={{
              'borderRadius': 2,
              'minHeight': 72,
              'flexDirection': 'column',
              'outlineOffset': 2,
              '&.Mui-focusVisible': { outline: 3, outlineColor: 'primary.main' },
            }}
          >
            <PlayingCard
              width={48}
              value={option}
              suit={suit}
              simple
              sx={{
                'transition': 'transform 160ms ease, opacity 160ms ease',
                'transform': selected ? 'scale(1)' : 'scale(0.88)',
                // 0.7 keeps the large numeral at 3:1 or more in both themes.
                'opacity': blocked ? 0.25 : selected ? 1 : 0.7,
                '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
              }}
            />
          </ButtonBase>
        );
      })}
    </Box>
  );
}
