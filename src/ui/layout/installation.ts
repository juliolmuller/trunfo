import { useSyncExternalStore } from 'react';

/**
 * Chrome's offer to install the app. Not in TypeScript's own types, since only
 * Chromium browsers have it.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * How the app can be installed from this browser: through the browser's own
 * window, or by hand, following instructions.
 */
export type InstallMethod = 'instructions' | 'prompt';

let offer: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setOffer(next: BeforeInstallPromptEvent | null): void {
  offer = next;
  listeners.forEach((listener) => listener());
}

// Listened to from the start, and not from a component: the browser sends it
// once, often before the first screen is ready.
window.addEventListener('beforeinstallprompt', (event) => {
  // The app makes the offer itself, instead of the browser's own banner.
  event.preventDefault();
  setOffer(event as BeforeInstallPromptEvent);
});
window.addEventListener('appinstalled', () => setOffer(null));

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);

  return () => listeners.delete(onChange);
}

/**
 * How the app can be installed right now, or `null` when it can't: it already
 * is, or the browser doesn't support it. Safari doesn't tell a page that the
 * app is installed, only that the page is the installed app.
 */
export function useInstallMethod(): InstallMethod | null {
  return useSyncExternalStore(subscribe, () => {
    if (offer) {
      return 'prompt';
    }

    return isSafariOnPhone() && !isInstalledOnPhone() ? 'instructions' : null;
  });
}

/**
 * Opens the browser's installation window. Each offer opens it only once.
 */
export async function promptInstallation(): Promise<'accepted' | 'dismissed'> {
  const current = offer;

  setOffer(null);

  if (!current) {
    return 'dismissed';
  }

  await current.prompt();

  return (await current.userChoice).outcome;
}

/**
 * Safari on an iPhone installs apps only by hand, from its share menu. The
 * other browsers there add their own name to the text or replace a part of it,
 * and the ones inside other apps leave a part of it out.
 */
function isSafariOnPhone(): boolean {
  return /iPhone.* Version\/[\d.]+ Mobile\/\w+ Safari\/[\d.]+$/.test(navigator.userAgent);
}

function isInstalledOnPhone(): boolean {
  return (navigator as { standalone?: boolean } & Navigator).standalone === true;
}
