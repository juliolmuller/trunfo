import { replace } from 'react-router';

import { isMatchCode, normalizeMatchCode } from '~/domain/matchCode';

/**
 * The parameter of a match's address that carries its code, as the QR code has
 * it.
 */
export const PASS_PARAM = 'pass';

/**
 * The codes this person came with, by match. They last while the app is open,
 * and are never stored.
 */
const passes = new Map<string, string>();

/**
 * The code the person came to the match with, if any.
 */
export function matchPass(matchId: string): null | string {
  return passes.get(matchId) ?? null;
}

export function keepMatchPass(matchId: string, code: string): void {
  passes.set(matchId, code);
}

export function forgetMatchPass(matchId: string): void {
  passes.delete(matchId);
}

/**
 * Keeps the code in the address of a match and opens the match without it,
 * before the page shows, so an address copied from the browser never lets
 * anyone in (docs/decisions.md#d41-joining-a-match-takes-its-code).
 */
export function takeMatchPass({
  params,
  request,
}: {
  params: { matchId?: string };
  request: Request;
}): null | Response {
  const url = new URL(request.url);
  const pass = url.searchParams.get(PASS_PARAM);

  if (pass === null) {
    return null;
  }

  const code = normalizeMatchCode(pass);

  if (params.matchId && isMatchCode(code)) {
    keepMatchPass(params.matchId, code);
  }

  url.searchParams.delete(PASS_PARAM);

  return replace(`${url.pathname}${url.search}`);
}
