import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Match, MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';

import { auth } from './firebase';
import * as sources from './matchSources';
import { loadHome, loadMatch } from './preload';

const known = vi.hoisted(() => ({
  authListener: (_user: { uid: string } | null): void => undefined,
  /**
   * The answers held back, of the reads named in `slow`.
   */
  held: [] as Array<() => void>,
  matches: [] as unknown[],
  slow: '',
  subscribed: [] as string[],
}));

vi.mock('firebase/auth', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  onAuthStateChanged: (_auth: unknown, listener: typeof known.authListener) => {
    known.authListener = listener;
  },
}));

vi.mock('./firebase', () => ({
  auth: { authStateReady: () => Promise.resolve(), currentUser: null },
  hasRealtimeDatabase: false,
}));
vi.mock('./profile', () => ({
  subscribeProfile: (_id: string, onNext: (profile: null) => void) => {
    if (known.slow === 'profile') {
      known.held.push(() => onNext(null));
    } else {
      onNext(null);
    }

    return () => undefined;
  },
}));
vi.mock('./matches', () => {
  const answer =
    (name: string, data: (key: string) => unknown) =>
    (key: string, onNext: (data: unknown) => void) => {
      known.subscribed.push(`${name}:${key}`);

      if (known.slow === name) {
        known.held.push(() => onNext(data(key)));
      } else {
        onNext(data(key));
      }

      return () => undefined;
    };
  const find = (id: string) =>
    (known.matches as Match[]).find((candidate) => candidate.id === id) ?? null;

  return {
    subscribeHands: answer('hands', () => []),
    subscribeMatch: answer('match', (id) => ({ data: find(id), fromCache: false })),
    subscribeMatchCode: answer('code', () => 'K7M2QX'),
    subscribeMatchesToFollow: answer('toFollow', () => []),
    subscribeMyMatches: answer('mine', () => known.matches),
    subscribeOfferedMatches: answer('offered', () => []),
  };
});

function signIn(uid: null | string): void {
  const user = uid === null ? null : { uid };

  Object.assign(auth, { currentUser: user });
  known.authListener(user);
}

/**
 * Lets the loads go on as far as they can without the answers held back.
 */
async function waitForHeld(): Promise<void> {
  await vi.waitFor(() => expect(known.held).not.toHaveLength(0));
  await new Promise((resolve) => setTimeout(resolve));
}

beforeEach(() => {
  signIn(null);
  signIn('ana');
  sources.matchSource.forget();
  sources.handsSource.forget();
  known.held = [];
  known.matches = [];
  known.slow = '';
  known.subscribed = [];
});

describe('loadHome', () => {
  it('reads nothing for someone signed out', async () => {
    signIn(null);
    await loadHome();

    expect(known.subscribed).toEqual([]);
  });

  it('loads the three lists of the user', async () => {
    await loadHome();

    expect(known.subscribed).toEqual(['mine:ana', 'offered:ana', 'toFollow:ana']);
  });

  it.each([
    ['signs out', [null]],
    ['signs out and back in', [null, 'ana']],
  ])('reads nothing for someone who %s while their profile loads', async (_, users) => {
    known.slow = 'profile';

    const loading = loadHome();

    await waitForHeld();
    users.forEach(signIn);
    await loading;

    expect(known.subscribed).toEqual([]);
  });

  it('does not go on to the matches of someone who signs out meanwhile', async () => {
    known.matches = [buildMatch({ id: 'm1' })];
    known.slow = 'offered';

    const loading = loadHome();

    await waitForHeld();
    signIn(null);
    await loading;

    expect(known.subscribed).toEqual(['mine:ana', 'offered:ana', 'toFollow:ana']);
  });

  it('goes on to the latest open matches, up to three', async () => {
    known.matches = [
      buildMatch({ id: 'closed', status: MatchStatus.CLOSED }),
      ...['m1', 'm2', 'm3', 'm4'].map((id) => buildMatch({ id })),
    ];
    await loadHome();
    await vi.waitFor(() => expect(known.subscribed).toContain('hands:m3'));

    expect(known.subscribed.filter((name) => name.startsWith('match:'))).toEqual([
      'match:m1',
      'match:m2',
      'match:m3',
    ]);
  });
});

describe('loadMatch', () => {
  it('loads the match, its hands and the code for its owner', async () => {
    known.matches = [buildMatch({ id: 'm1', owner: 'ana', status: MatchStatus.PLAYERS_JOINING })];
    await loadMatch('m1');

    expect(known.subscribed).toEqual(['match:m1', 'hands:m1', 'code:m1']);
  });

  it('does not ask for the code for someone who may not see it', async () => {
    known.matches = [
      buildMatch({ id: 'm1', owner: 'bia', players: [], status: MatchStatus.PLAYERS_JOINING }),
    ];
    await loadMatch('m1');

    expect(known.subscribed).toEqual(['match:m1', 'hands:m1']);
  });

  it.each([
    ['signs out', [null]],
    ['signs out and back in', [null, 'ana']],
  ])('does not ask for the code once its owner %s', async (_, users) => {
    known.matches = [buildMatch({ id: 'm1', owner: 'ana', status: MatchStatus.PLAYERS_JOINING })];
    known.slow = 'match';

    const loading = loadMatch('m1');

    await waitForHeld();
    users.forEach(signIn);
    known.held.forEach((answer) => answer());
    await loading;

    expect(known.subscribed).toEqual(['match:m1', 'hands:m1']);
  });

  it('drops what it loaded for a user once their session ends', async () => {
    await loadHome();
    signIn(null);

    expect(sources.myMatchesSource.read('ana').data).toBeUndefined();
  });
});
