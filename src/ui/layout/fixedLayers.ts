/**
 * What stays in place while the page between them changes. Each needs a name of
 * its own to be drawn above the moving pages.
 */
export const FIXED_LAYERS = {
  appBar: 'trunfo-app-bar',
  bottomTabs: 'trunfo-bottom-tabs',
  feedback: 'trunfo-feedback',
  installPrompt: 'trunfo-install-prompt',
  updatePrompt: 'trunfo-update-prompt',
} as const;
