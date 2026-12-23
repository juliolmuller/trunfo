/**
 * How tall the bar of tabs at the bottom of the screen is, without the safe
 * area below it.
 */
export const BOTTOM_BAR_HEIGHT = 64;

/**
 * The CSS variable that holds the height of the bar while one is on screen.
 */
export const BOTTOM_BAR_VARIABLE = '--trunfo-bottom-bar-height';

/**
 * How much of the bottom of the screen is taken: the phone's safe area and,
 * while it is on screen, the bar of tabs. Whatever sits at the bottom of the
 * page or of the screen starts above it.
 */
export const BOTTOM_INSET = `var(${BOTTOM_BAR_VARIABLE}, 0px) + env(safe-area-inset-bottom)`;
