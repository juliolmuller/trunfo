import { defaultSettings } from '~/domain/settings';
import {
  type Hand,
  type HandEntry,
  type Match,
  type MatchPlayer,
  MatchStatus,
} from '~/domain/types';

const EPOCH = new Date('2026-12-15T20:00:00Z');

export function buildPlayer(overrides: Partial<MatchPlayer> = {}): MatchPlayer {
  const seat = overrides.seat ?? 1;
  const id = overrides.id ?? `p${seat}`;
  const kind = overrides.kind ?? 'guest';

  return {
    id,
    kind,
    name: `Player ${seat}`,
    userId: kind === 'user' ? id : null,
    photoURL: null,
    seat,
    startingScore: 0,
    joinedAt: EPOCH,
    active: true,
    ...overrides,
  };
}

/**
 * `count` players with ids `p1`, `p2`, … in seats 1, 2, …
 */
export function buildPlayers(count: number, overrides: Partial<MatchPlayer> = {}): MatchPlayer[] {
  return Array.from({ length: count }, (_, index) =>
    buildPlayer({ seat: index + 1, ...overrides }),
  );
}

export function buildMatch(overrides: { playerCount?: number } & Partial<Match> = {}): Match {
  const { playerCount = 3, ...rest } = overrides;
  const players = rest.players ?? buildPlayers(playerCount);

  return {
    id: 'match-1',
    name: 'Natal na casa da vó',
    owner: 'owner-uid',
    createdBy: 'owner-uid',
    createdAt: EPOCH,
    status: MatchStatus.AWAITING,
    settings: defaultSettings(players.length),
    players,
    memberIds: ['owner-uid'],
    currentHandId: null,
    handsPlayed: 0,
    activePlayerCount: players.filter((player) => player.active).length,
    lastSeat: players.reduce((highest, player) => Math.max(highest, player.seat), 0),
    ...rest,
  };
}

/**
 * A hand for the given players. `bids` and `tricksWon` list values by seat
 * order; `undefined` or `null` leave the value unsubmitted.
 */
export function buildHand(
  options: {
    bids?: ReadonlyArray<null | number | undefined>;
    tricksWon?: ReadonlyArray<null | number | undefined>;
  } & Partial<Omit<Hand, 'entries'>> = {},
): Hand {
  const { bids = [], tricksWon = [], ...overrides } = options;
  const players = overrides.players ?? ['p1', 'p2', 'p3'];
  const entries: Record<string, HandEntry> = {};

  players.forEach((playerId, index) => {
    entries[playerId] = { bid: bids[index] ?? null, tricksWon: tricksWon[index] ?? null };
  });

  return {
    id: `hand-${overrides.index ?? 0}`,
    index: 0,
    cardsPerHand: 3,
    leadPlayer: players[0] ?? 'p1',
    playerTurn: null,
    players,
    entries,
    createdAt: EPOCH,
    closedAt: null,
    ...overrides,
  };
}
