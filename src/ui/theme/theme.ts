import { alpha, createTheme, type Theme } from '@mui/material/styles';

import { type BidOutcome } from '~/domain/playerStats';
import { DECK_COLORS, type DeckColor } from '~/domain/types';

export const SUITS = DECK_COLORS;
export type Suit = DeckColor;

/**
 * The colors that tell how a bid turned out, in charts.
 */
type OutcomeColors = Record<BidOutcome, string>;

type SuitOutlines = Partial<Record<Suit, string>>;

declare module '@mui/material/styles' {
  interface Palette {
    felt: { contrastText: string; dark: string; main: string };
    outcome: OutcomeColors;
    suit: Record<Suit, string>;
    suitOutline: SuitOutlines;
    suitText: Record<Suit, string>;
  }

  interface PaletteOptions {
    felt?: { contrastText: string; dark: string; main: string };
    outcome?: OutcomeColors;
    suit?: Record<Suit, string>;
    suitOutline?: SuitOutlines;
    suitText?: Record<Suit, string>;
  }

  interface TypographyVariants {
    numeral: React.CSSProperties;
  }

  interface TypographyVariantsOptions {
    numeral?: React.CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    numeral: true;
  }
}

const suit: Record<Suit, string> = {
  red: '#d90102',
  green: '#018a2f',
  yellow: '#e3a81f',
  blue: '#0041ae',
};

/**
 * The outline of the numerals of a suit too light to read on the ivory card by
 * itself: a deeper tone of the same color, close enough not to look like a
 * border, with a 3:1 contrast on the card.
 */
const suitOutline: SuitOutlines = { yellow: '#bd7d06' };

/**
 * The suit colors darkened just enough for small numerals (avatars, pickers,
 * badges) to keep a 4.5:1 contrast on the ivory card, down to its darkest edge
 * (`#eee5d7`), and under the ivory initials of an avatar. Big cards keep the
 * deck's own colors, and so does a suit with an outline (`suitOutline`), at
 * every size.
 */
const suitText: Record<Suit, string> = {
  red: '#b30102',
  green: '#017528',
  yellow: '#7a5c00',
  blue: '#0041ae',
};

/**
 * Told apart by people with any color vision, next to each other and on the
 * paper of each theme. A chart still names them, never by color alone.
 */
const outcome: Record<'dark' | 'light', OutcomeColors> = {
  light: { hit: '#1e7a3c', zeroHit: '#3b6fd0', missed: '#b3261e' },
  dark: { hit: '#3fa868', zeroHit: '#5b8fe0', missed: '#e0675c' },
};

const display = '"Playfair Display", "Times New Roman", serif';
const body = '"Inter Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const theme: Theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#1b5e43', dark: '#12432f', light: '#3f8a68', contrastText: '#fffdf7' },
        secondary: { main: '#9a5f0c', dark: '#784907', light: '#c58a33', contrastText: '#fffdf7' },
        success: { main: '#1e7a3c' },
        error: { main: '#b3261e' },
        warning: { main: '#9a5f0c' },
        background: { default: '#f5efe3', paper: '#fffdf7' },
        text: { primary: '#1d2721', secondary: '#55625a' },
        divider: alpha('#1d2721', 0.12),
        suit,
        suitOutline,
        suitText,
        outcome: outcome.light,
        felt: { main: '#1b5e43', dark: '#0f3a29', contrastText: '#fffdf7' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#7fcfa6', dark: '#5bb388', light: '#a5e0c2', contrastText: '#0c1611' },
        secondary: { main: '#e9b45c', dark: '#cf963a', light: '#f3cd8c', contrastText: '#1a1206' },
        success: { main: '#7fd39b' },
        error: { main: '#ff8a80' },
        warning: { main: '#e9b45c' },
        background: { default: '#0c1611', paper: '#14211a' },
        text: { primary: '#eef1ea', secondary: '#a9b6ad' },
        divider: alpha('#eef1ea', 0.12),
        suit,
        suitOutline,
        suitText,
        outcome: outcome.dark,
        felt: { main: '#1b4a36', dark: '#0f2b1f', contrastText: '#fffdf7' },
      },
    },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: body,
    h1: {
      fontFamily: display,
      fontWeight: 700,
      fontSize: '2.4rem',
      lineHeight: 1.1,
      letterSpacing: '-0.01em',
    },
    h2: { fontFamily: display, fontWeight: 700, fontSize: '1.9rem', lineHeight: 1.15 },
    h3: { fontFamily: display, fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.2 },
    h4: { fontFamily: display, fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.25 },
    h5: { fontWeight: 650, fontSize: '1.05rem' },
    h6: { fontWeight: 650, fontSize: '0.95rem' },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
    overline: { fontWeight: 650, letterSpacing: '0.12em' },
    numeral: {
      fontFamily: display,
      fontWeight: 700,
      fontVariantNumeric: 'lining-nums tabular-nums',
      lineHeight: 1,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        'body': { WebkitTapHighlightColor: 'transparent' },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
          },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, minHeight: 44, paddingInline: 20 },
        sizeLarge: { minHeight: 52, fontSize: '1rem', paddingInline: 28 },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { minWidth: 44, minHeight: 44 } },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        outlined: ({ theme: current }) => ({ borderColor: current.palette.divider }),
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: 20 } },
    },
    MuiChip: {
      styleOverrides: { root: { fontWeight: 600 } },
    },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: 24 } },
    },
    MuiTextField: {
      defaultProps: { fullWidth: true },
    },
    MuiTab: {
      styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 48 } },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
    },
  },
});

/**
 * The deck color of a player or user, picked from their id so it stays the same
 * in every match, whatever their name or place at the table.
 */
export function suitFor(id: string): Suit {
  let hash = 0;

  for (const character of id) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 1_000_003;
  }

  return SUITS[hash % SUITS.length] as Suit;
}
