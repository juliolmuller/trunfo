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
