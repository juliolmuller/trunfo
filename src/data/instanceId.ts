const STORAGE_KEY = 'trunfo.instance';

/**
 * The id this tab left for itself when it was reloaded. It is taken out at
 * once: a duplicated tab starts with a copy of the storage of the first, and
 * must not find an id there.
 */
function takeStoredId(): null | string {
  try {
    const id = sessionStorage.getItem(STORAGE_KEY);

    sessionStorage.removeItem(STORAGE_KEY);

    return id;
  } catch {
    return null;
  }
}

function newId(): string {
  // Unlike `randomUUID`, it also works on a phone testing over plain HTTP.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/**
 * Tells this instance of the app, one tab or one installed app, from the others
 * of the same user. It survives a reload, so a page never conflicts with the
 * connection it had a moment before. Imported at startup, to take the id before
 * the tab can be duplicated.
 */
export const instanceId = takeStoredId() ?? newId();

window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(STORAGE_KEY, instanceId);
  } catch {
    // Without storage, a reload only asks where to use the match.
  }
});

// The page came back as it was, without loading again.
window.addEventListener('pageshow', takeStoredId);

const PLACE_KEY = 'trunfo.instance.place.';

/**
 * Remembers that this instance was already told whether a match is in use here
 * or elsewhere, so after a reload it asks before taking the match from whoever
 * came next. It goes with the id, which a duplicated tab doesn't share.
 */
export function rememberPlace(place: string): void {
  try {
    sessionStorage.setItem(PLACE_KEY + place, instanceId);
  } catch {
    // Without storage, a reload opens the match as a new tab does.
  }
}

export function isKnownPlace(place: string): boolean {
  try {
    return sessionStorage.getItem(PLACE_KEY + place) === instanceId;
  } catch {
    return false;
  }
}

/**
 * For when the user leaves the match: opening it again is a new start.
 */
export function forgetPlace(place: string): void {
  try {
    sessionStorage.removeItem(PLACE_KEY + place);
  } catch {
    // Nothing was stored.
  }
}
