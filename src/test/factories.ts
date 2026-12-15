import {
  BidSumRule,
  type Hand,
  type HandLog,
  type Match,
  MatchStatus,
  type Player,
  ScoringMode,
} from '~/models';

const DEFAULT_DATE = new Date('2026-01-01T12:00:00.000Z');

export function buildPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'player-1',
    name: 'Ana',
    avatar: 'https://avatar.test/ana.svg',
    order: 1,
    addedAt: new Date(DEFAULT_DATE),
    ...overrides,
  };
}

export function buildHandLog(overrides: Partial<HandLog> = {}): HandLog {
  return {
    id: 'log-1',
    player: 'player-1',
    bid: 0,
    tricksWon: 0,
    ...overrides,
  };
}

export function buildHand(overrides: Partial<Hand> = {}): Hand {
  return {
    id: 'hand-1',
    createdAt: new Date(DEFAULT_DATE),
    cardsPerHand: 3,
    leadPlayer: 'player-1',
    logs: [],
    ...overrides,
  };
}

export function buildMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'match-1',
    key: 'ABC123',
    name: 'Jogo de teste',
    createdAt: new Date(DEFAULT_DATE),
    createdBy: 'user-1',
    status: MatchStatus.PLAYERS_JOINING,
    players: [],
    hands: [],
    scoringMode: ScoringMode.STANDARD,
    bidSumRule: BidSumRule.FREE,
    zeroBidScores: false,
    ...overrides,
  };
}
