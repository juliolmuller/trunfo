import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Match, MatchStatus } from '~/domain/types';
import { buildMatch } from '~/test/factories';

import { auth } from './firebase';
import * as sources from './matchSources';
import { loadHome, loadMatch } from './preload';
import { profileSource } from './profileSource';

const known = vi.hoisted(() => ({ matches: [] as unknown[], subscribed: [] as string[] }));

vi.mock('./firebase', () => ({
  auth: { authStateReady: () => Promise.resolve(), currentUser: null },
  hasRealtimeDatabase: false,
}));
vi.mock('./profile', () => ({
  subscribeProfile: (_id: string, onNext: (profile: null) => void) => {
    onNext(null);

    return () => undefined;
  },
}));
vi.mock('./matches', () => {
  const answer =
    (name: string, data: (key: string) => unknown) =>
    (key: string, onNext: (data: unknown) => void) => {
      known.subscribed.push(`${name}:${key}`);
      onNext(data(key));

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
  Object.assign(auth, { currentUser: uid && { uid } });
}

beforeEach(() => {
  signIn('ana');
  sources.forgetUserMatches('ana');
  sources.matchSource.forget();
  sources.handsSource.forget();
  known.matches = [];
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

  it('reads nothing for someone who signs out while their profile loads', async () => {
    vi.spyOn(profileSource, 'load').mockImplementationOnce(() => {
      signIn(null);

      return Promise.resolve({ data: null, error: null });
    });
    await loadHome();

    expect(known.subscribed).toEqual([]);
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

  it('does not ask for the code once its owner signs out', async () => {
    const match = buildMatch({ id: 'm1', owner: 'ana', status: MatchStatus.PLAYERS_JOINING });

    vi.spyOn(sources.matchSource, 'load').mockImplementationOnce(async () => {
      // Late enough for the session to have been read.
      await new Promise((resolve) => setTimeout(resolve));
      signIn(null);

      return { data: { data: match, fromCache: false }, error: null };
    });
    await loadMatch('m1');

    expect(known.subscribed).toEqual(['hands:m1']);
  });
});
