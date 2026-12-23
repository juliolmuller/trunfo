import Button, { type ButtonProps } from '@mui/material/Button';
import { type ReactNode, useEffect, useRef } from 'react';

import { isCombination, useKeyTarget } from './KeyboardProvider';
import { useEnterHint } from './KeyCap';
import { ENTER_GUARD_MS } from './useNumberKeys';

export interface EnterButtonProps extends Omit<
  ButtonProps,
  'endIcon' | 'onClick' | 'onKeyDown' | 'ref'
> {
  onClick: () => void;
}

/**
 * The main action of a phase, which Enter runs wherever the focus is. Right
 * after it becomes available Enter does nothing for a moment, so a second tap
 * meant for the last bid or result doesn't move the match on. A click always
 * acts at once.
 */
export function EnterButton({ disabled, loading, onClick, ...props }: EnterButtonProps): ReactNode {
  const ref = useRef<HTMLButtonElement>(null);
  const readySince = useRef(0);
  const ready = !disabled && !loading;
  const hint = useEnterHint(ready);

  useEffect(() => {
    if (ready) {
      readySince.current = Date.now();
    }
  }, [ready]);

  const accepts = (event: Pick<KeyboardEvent, 'repeat'>): boolean =>
    !event.repeat && Date.now() - readySince.current >= ENTER_GUARD_MS;

  useKeyTarget(ref, 'action', (event) => {
    if (event.key !== 'Enter' || !ready) {
      return false;
    }

    if (accepts(event)) {
      onClick();
    }

    return true;
  });

  return (
    <Button
      {...props}
      {...hint}
      ref={ref}
      disabled={disabled}
      loading={loading}
      onClick={() => onClick()}
      onKeyDown={(event) => {
        // With the focus here, the browser turns Enter into a click.
        if (event.key === 'Enter' && !isCombination(event) && !accepts(event)) {
          event.preventDefault();
        }
      }}
    />
  );
}
