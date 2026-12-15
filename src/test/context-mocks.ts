import { vi } from 'vitest';

import { type AuthContextProps } from '~/contexts/auth.context';
import { type MatchContextProps } from '~/contexts/match.context';
import { type User } from '~/models';

export function buildAuthValue(user?: User): AuthContextProps {
  return {
    isAuthenticated: Boolean(user),
    isLoading: false,
    user,
    signInWithFacebook: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
  };
}

export function buildMatchValue(overrides: Partial<MatchContextProps> = {}): MatchContextProps {
  return {
    isLoading: false,
    activeMatch: undefined,
    activeHand: undefined,
    activeMatchHands: [],
    activeMatchPlayers: [],
    recentMatches: [],
    userMatches: [],
    findMatchByKey: vi.fn(),
    connectToMatch: vi.fn(),
    createMatch: vi.fn(),
    updateMatch: vi.fn(),
    addOfflinePlayer: vi.fn(),
    addCurrentUser: vi.fn(),
    updatePlayer: vi.fn(),
    removePlayer: vi.fn(),
    reorderPlayers: vi.fn(),
    startMatch: vi.fn(),
    reopenPlayersJoining: vi.fn(),
    endMatch: vi.fn(),
    createHand: vi.fn(),
    updateHand: vi.fn(),
    startHand: vi.fn(),
    abortHand: vi.fn(),
    updateLog: vi.fn(),
    calculateHandScore: vi.fn(),
    ...overrides,
  };
}
