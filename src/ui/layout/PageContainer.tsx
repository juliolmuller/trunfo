import Container from '@mui/material/Container';
import { type SxProps, type Theme } from '@mui/material/styles';
import { type ReactNode } from 'react';

import { BOTTOM_INSET } from './bottomBar';

/**
 * How far below the top of the screen the page starts on wide screens: the
 * sticky app bar and its bottom border.
 */
export const APP_BAR_OFFSET = 'calc(65px + env(safe-area-inset-top))';

const pageGutters: SxProps<Theme> = {
  pt: { xs: 2, md: 4 },
  pb: { xs: `calc(24px + ${BOTTOM_INSET})`, md: `calc(32px + ${BOTTOM_INSET})` },
  px: { xs: 'max(16px, env(safe-area-inset-left))', md: 4 },
};

/**
 * The centered column every page's content sits in. A full-bleed page uses it
 * for the part of the screen beside its panels.
 */
export function PageContainer({ children }: { children: ReactNode }): ReactNode {
  return (
    <Container maxWidth="xl" sx={pageGutters}>
      {children}
    </Container>
  );
}
