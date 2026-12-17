/**
 * Reads a match id from what a person pasted: a full match link
 * (`https://…/matches/abc123`) or the bare id. Returns `null` otherwise.
 */
export function parseMatchLink(text: string): null | string {
  const value = text.trim();
  const fromPath = /\/matches\/([\w-]{6,})/.exec(value);

  if (fromPath) {
    return fromPath[1] ?? null;
  }

  return /^[\w-]{6,}$/.test(value) ? value : null;
}
