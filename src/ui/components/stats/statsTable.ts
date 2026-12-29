/**
 * The look of a table of results: numbers at the right, under small headings.
 */
export const STATS_TABLE = {
  'width': '100%',
  'borderCollapse': 'collapse',
  'fontVariantNumeric': 'tabular-nums',
  '& th, & td': { textAlign: 'right', pl: { xs: 1, sm: 2 } },
  '& th:first-of-type': { textAlign: 'left', pl: 0 },
  '& thead th': {
    typography: 'caption',
    color: 'text.secondary',
    fontWeight: 600,
    pb: 1,
  },
  '& tbody tr': { height: 48, borderTop: 1, borderColor: 'divider' },
} as const;

/**
 * The cell with a player's name, which takes the room the numbers leave. Long
 * names are cut, so the numbers stay on the screen.
 */
export const PLAYER_CELL = {
  width: '100%',
  maxWidth: 0,
  fontWeight: 'inherit',
  textAlign: 'left !important',
} as const;
