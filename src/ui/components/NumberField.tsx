import TextField from '@mui/material/TextField';
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useState } from 'react';

import { t } from '../i18n/t';

export interface NumberFieldProps {
  autoFocus?: boolean;
  label: string;
  max: number;
  /**
   * Hears `null` while the field has no number that can be used.
   */
  onChange: (value: null | number) => void;
  value: null | number;
}

/**
 * A whole number from 0 to `max`, typed. Entering the field selects what it
 * has, so typing replaces it.
 */
export function NumberField({
  autoFocus,
  label,
  max,
  onChange,
  value,
}: NumberFieldProps): ReactNode {
  const [text, setText] = useState(value === null ? '' : String(value));
  const tooHigh = text !== '' && Number(text) > max;

  const change = (next: string): void => {
    const digits = next.replaceAll(/\D/g, '');

    setText(digits);
    onChange(digits === '' || Number(digits) > max ? null : Number(digits));
  };

  const step = (event: ReactKeyboardEvent): void => {
    const direction = { ArrowDown: -1, ArrowUp: 1 }[event.key];

    if (direction) {
      event.preventDefault();

      // A number that is too high stays until it is retyped: a step would swap
      // the typo for the maximum.
      if (tooHigh) {
        return;
      }

      change(text === '' ? '0' : String(Math.min(max, Math.max(0, Number(text) + direction))));
    }
  };

  return (
    <TextField
      autoFocus={autoFocus}
      size="small"
      label={label}
      value={text}
      onChange={(event) => change(event.target.value)}
      onFocus={(event) => event.target.select()}
      onKeyDown={step}
      error={tooHigh}
      helperText={tooHigh ? t('keyboard.tooHigh', { max }) : undefined}
      slotProps={{ htmlInput: { autoComplete: 'off', inputMode: 'numeric' } }}
      sx={{ width: 110 }}
    />
  );
}
