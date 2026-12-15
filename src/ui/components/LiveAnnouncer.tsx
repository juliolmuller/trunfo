import Box from '@mui/material/Box';
import { type ReactNode } from 'react';

export const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const;

/**
 * Reads important live changes (a new turn, a score update) to screen readers,
 * politely.
 */
export function LiveAnnouncer({ message }: { message: string }): ReactNode {
  return (
    <Box role="status" aria-live="polite" aria-atomic="true" sx={visuallyHidden}>
      {message}
    </Box>
  );
}
