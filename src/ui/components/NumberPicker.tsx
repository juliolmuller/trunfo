import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { type ReactNode, useId, useRef } from 'react';

import { PlayingCard } from '../cards/PlayingCard';
import { type Suit } from '../theme/theme';

export interface NumberPickerProps {
  /**
   * Values that can be picked. Defaults to every value from 0 to `max`.
   */
  allowed?: readonly number[];
  disabled?: boolean;
  /**
   * Accessible name of the group, such as "Quantas rodadas você vai fazer?".
   */
  label: string;
  max: number;
  onChange: (value: number) => void;
  suit?: Suit;
  value: null | number;
}

/**
 * Picks a number from 0 to `max` by tapping a card. Large touch targets, a
 * radio group for keyboards and screen readers, and disallowed values shown but
 * not selectable, so the rule behind them stays visible.
 */
export function NumberPicker({
  label,
  max,
  value,
  onChange,
  allowed,
  suit = 'green',
  disabled = false,
}: NumberPickerProps): ReactNode {
  const name = useId();
  const values = Array.from({ length: max + 1 }, (_, index) => index);
  const allowedSet = new Set(allowed ?? values);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  // The one option reached with Tab: the selected value while it can still be
  // picked, otherwise the first value that can.
  const tabStop =
    value !== null && allowedSet.has(value)
      ? value
      : (values.find((option) => allowedSet.has(option)) ?? null);

  return (
    <Box
      role="radiogroup"
      aria-label={label}
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))',
        gap: 1,
        py: 1,
      }}
    >
      {values.map((option) => {
        const selected = value === option;
        const blocked = disabled || !allowedSet.has(option);

        return (
          <ButtonBase
            key={option}
            ref={(element: HTMLButtonElement | null) => {
              buttons.current[option] = element;
            }}
            role="radio"
            aria-checked={selected}
            aria-label={String(option)}
            name={name}
            disabled={blocked}
            onClick={() => onChange(option)}
            onKeyDown={(event) => {
              const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];

              if (step) {
                event.preventDefault();

                let next = (value ?? -step) + step;

                while (next >= 0 && next <= max && !allowedSet.has(next)) {
                  next += step;
                }

                if (next >= 0 && next <= max) {
                  onChange(next);
                  // Focus follows the selection, as in any radio group.
                  buttons.current[next]?.focus();
                }
              }
            }}
            tabIndex={!disabled && option === tabStop ? 0 : -1}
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
