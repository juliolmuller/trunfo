import Box from '@mui/material/Box';
import { type ReactNode } from 'react';

import { useKeyboard } from './KeyboardProvider';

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
 * label, on devices where the hints are shown.
 */
export function useKeyHint(
  key: string,
  active = true,
): {
  'aria-keyshortcuts'?: string;
  'endIcon'?: ReactNode;
} {
  const { available, enabled } = useKeyboard();

  if (!available || !enabled || !active) {
    return {};
  }

  return {
    'aria-keyshortcuts': key,
    'endIcon': <ButtonKey>{key}</ButtonKey>,
  };
}

export function useEnterHint(active = true): ReturnType<typeof useKeyHint> {
  return useKeyHint('Enter', active);
}
