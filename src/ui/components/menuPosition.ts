import { type MenuProps } from '@mui/material/Menu';

/**
 * Opens a menu below its button with their right edges aligned. For buttons at
 * the end of a row, where a menu that grows to the right would leave the page's
 * content.
 */
export const BELOW_END_OF_ROW = {
  anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
  transformOrigin: { vertical: 'top', horizontal: 'right' },
} as const satisfies Partial<MenuProps>;
