import Box from '@mui/material/Box';
import { type ReactNode } from 'react';

import { useKeyboard } from './KeyboardProvider';

/**
 * How the keys that move the match on are shown.
 */
export const CTRL_ENTER = 'Ctrl + Enter';

/**
 * A key as printed on a keyboard.
 */
export function KeyCap({ children }: { children: ReactNode }): ReactNode {
  return (
    <Box
      component="kbd"
      sx={{
        display: 'inline-block',
        minWidth: '1.75em',
        px: 0.75,
        py: 0.25,
        border: 1,
        borderColor: 'currentColor',
        borderRadius: 1,
        fontFamily: 'inherit',
        fontSize: '0.75rem',
        fontWeight: 600,
        lineHeight: 1.3,
        textAlign: 'center',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Box>
  );
}

/**
 * The key that presses a button, beside its label. Hidden from screen readers,
 * which hear it from `aria-keyshortcuts`.
 */
export function ButtonKey({ children }: { children: ReactNode }): ReactNode {
  return (
    <Box component="span" aria-hidden sx={{ display: 'inline-flex' }}>
      <KeyCap>{children}</KeyCap>
    </Box>
  );
}

/**
 * The letter that runs a menu item, at its right edge, on devices where the
 * hints are shown.
 */
export function MenuKey({ children }: { children: ReactNode }): ReactNode {
  const { available, enabled } = useKeyboard();

  return (
    available
    && enabled && (
      <Box
        component="span"
        aria-hidden
        sx={{
          ml: 'auto',
          pl: 3,
          display: 'inline-flex',
          color: 'text.secondary',
        }}
      >
        <KeyCap>{children}</KeyCap>
      </Box>
    )
  );
}

/**
 * What a button pressed with a key shows and tells about it: the key beside its
 * label, on devices where the hints are shown. `ariaKey` is its name for
 * `aria-keyshortcuts`, when it isn't the one on the screen.
 */
export function useKeyHint(
  key: string,
  active = true,
  ariaKey = key,
): {
  'aria-keyshortcuts'?: string;
  'endIcon'?: ReactNode;
} {
  const { available, enabled } = useKeyboard();

  if (!available || !enabled || !active) {
    return {};
  }

  return {
    'aria-keyshortcuts': ariaKey,
    'endIcon': <ButtonKey>{key}</ButtonKey>,
  };
}

export function useEnterHint(active = true): ReturnType<typeof useKeyHint> {
  return useKeyHint('Enter', active);
}

export function useCtrlEnterHint(active = true): ReturnType<typeof useKeyHint> {
  return useKeyHint(CTRL_ENTER, active, 'Control+Enter Meta+Enter');
}
