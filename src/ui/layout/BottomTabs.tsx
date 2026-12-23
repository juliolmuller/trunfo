import GlobalStyles from '@mui/material/GlobalStyles';
import Paper from '@mui/material/Paper';
import { tabClasses } from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { type ReactNode } from 'react';

import { BOTTOM_BAR_HEIGHT, BOTTOM_BAR_VARIABLE, BOTTOM_INSET } from './bottomBar';
import { FIXED_LAYERS } from './fixedLayers';

export interface BottomTabsProps<Value extends string> {
  /**
   * The `Tab`s, each with an icon and a label.
   */
  children: ReactNode;
  /**
   * The name of the group of tabs, for assistive technology.
   */
  label: string;
  onChange: (value: Value) => void;
  value: Value;
}

/**
 * Tabs in a bar fixed at the bottom of the screen, in thumb reach, like the
 * navigation bar of an Android app. While it is on screen, the page and the
 * messages at the bottom of the screen make room for it.
 */
export function BottomTabs<Value extends string>({
  value,
  onChange,
  label,
  children,
}: BottomTabsProps<Value>): ReactNode {
  return (
    <>
      <GlobalStyles
        styles={{
          ':root': {
            [BOTTOM_BAR_VARIABLE]: `${BOTTOM_BAR_HEIGHT}px`,
            // What gets the keyboard focus is never left behind the bar.
            scrollPaddingBottom: `calc(${BOTTOM_INSET})`,
          },
        }}
      />
      <Paper
        square
        // Keeps its width when a dialog takes the page's scrollbar away.
        className="mui-fixed"
        sx={{
          position: 'fixed',
          insetInline: 0,
          bottom: 0,
          zIndex: 'appBar',
          borderTop: 1,
          borderColor: 'divider',
          pb: 'env(safe-area-inset-bottom)',
          pl: 'env(safe-area-inset-left)',
          pr: 'env(safe-area-inset-right)',
          viewTransitionName: FIXED_LAYERS.bottomTabs,
        }}
      >
        <Tabs
          value={value}
          onChange={(_, next: Value) => onChange(next)}
          variant="fullWidth"
          aria-label={label}
          // The pill behind the icon marks the open tab, instead of a line.
          slotProps={{ indicator: { sx: { display: 'none' } } }}
          sx={{
            maxWidth: 'sm',
            mx: 'auto',
            [`& .${tabClasses.root}`]: {
              height: BOTTOM_BAR_HEIGHT - 1,
              minHeight: 0,
              p: 0,
              fontSize: '0.75rem',
            },
            [`& .${tabClasses.icon}`]: {
              boxSizing: 'content-box',
              px: 2.5,
              py: 0.5,
              mb: 0.25,
              borderRadius: 999,
              transition: 'background-color 150ms',
            },
            [`& .${tabClasses.selected} .${tabClasses.icon}`]: {
              bgcolor: 'color-mix(in srgb, var(--mui-palette-primary-main) 20%, transparent)',
            },
          }}
        >
          {children}
        </Tabs>
      </Paper>
    </>
  );
}
