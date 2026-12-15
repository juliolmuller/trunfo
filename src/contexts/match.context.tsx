import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useNavigate } from 'react-router';

import { useAuth } from '~/helpers/hooks/useAuth';
import { calculateSimplifiedScore, calculateStandardScore } from '~/helpers/match-utils';
import {
  type Hand,
  type HandLog,
  type Match,
  MatchStatus,
  type Player,
  ScoringMode,
} from '~/models';
import { matchService } from '~/services';

export interface MatchContextProps {
  abortHand: () => Promise<void>;
  activeHand: Hand | undefined;
  activeMatch: Match | undefined;
  activeMatchHands: Hand[];
  activeMatchPlayers: Player[];
  addCurrentUser: () => Promise<void>;
  addOfflinePlayer: (playerName: string) => Promise<void>;
  calculateHandScore: (bid: number, tricksWon: number) => number;
  connectToMatch: (matchId: Match['id']) => void;
  createHand: (handData: Pick<Hand, 'cardsPerHand' | 'leadPlayer'>) => Promise<void>;
  createMatch: (match: Partial<Match>) => Promise<void>;
  endMatch: () => Promise<void>;
  findMatchByKey: (matchKey: Match['key']) => Promise<void>;
  isLoading: boolean;
  recentMatches: Match[];
  removePlayer: (playerId: Player['id']) => Promise<void>;
  reopenPlayersJoining: () => Promise<void>;
  reorderPlayers: (playersIds: Array<Player['id']>) => Promise<void>;
  startHand: () => Promise<void>;
  startMatch: () => Promise<void>;
  updateHand: (data: Partial<Hand>) => Promise<void>;
  updateLog: (logId: HandLog['id'], data: Partial<HandLog>) => Promise<void>;
  updateMatch: (data: Partial<Match>) => Promise<void>;
  updatePlayer: (playerId: Player['id'], data: Partial<Player>) => Promise<void>;
  userMatches: Match[];
}

export interface MatchProviderProps {
  children: ReactNode;
}

export const MatchContext = createContext({} as MatchContextProps);

export function MatchProvider({ children }: MatchProviderProps): ReactNode {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isLoading] = useState(true);
  const [activeMatchId, setActiveMatchId] = useState<Match['id']>();
  const [activeMatch, setActiveMatch] = useState<Match>();
  const [recentMatches] = useState<Match[]>([]);
  const [userMatches] = useState<Match[]>([]);
  const activeHand = useMemo(() => {
    if (!activeMatch?.hands.length) {
      return undefined;
    }

    return activeMatch.hands.reduce((latest, hand) => {
      return latest.createdAt > hand.createdAt ? latest : hand;
    });
  }, [activeMatch]);

  const findMatchByKey = useCallback(
    async (matchKey: Match['key']) => {
      try {
        const matchId = await matchService.findMatchByKey(matchKey);

        navigate({
          pathname: `/match/${matchId}`,
          hash: matchKey,
        });
      } catch {
        setActiveMatchId(undefined);
        alert('Nenhum jogo encontrado!');
      }
    },
    [navigate],
  );

  const connectToMatch = useCallback((matchId: Match['id']) => {
    setActiveMatchId(matchId);
  }, []);

  const createMatch = useCallback(
    async (match: Partial<Match>) => {
      const matchId = await matchService.createMatch(match);

      navigate(`/match/${matchId}`, { replace: true });
    },
    [navigate],
  );

  const updateMatch = useCallback(
    async (data: Partial<Match>) => {
      if (activeMatchId) {
        await matchService.updateMatch(activeMatchId, { ...data });
      }
    },
    [activeMatchId],
  );

  const addOfflinePlayer = useCallback(
    async (playerName: string) => {
      if (activeMatchId) {
        await matchService.addOfflinePlayer(activeMatchId, playerName);
      }
    },
    [activeMatchId],
  );

  const addCurrentUser = useCallback(async () => {
    if (!user || !activeMatch) {
      return;
    }

    if (activeMatch.players.find((player) => player.userId === user.id)) {
      return;
    }

    await matchService.addSignedUser(activeMatch.id, user);
  }, [activeMatch, user]);

  const updatePlayer = useCallback(
    async (playerId: Player['id'], data: Partial<Player>) => {
      if (activeMatchId) {
        await matchService.updatePlayer(activeMatchId, playerId, { ...data });
      }
    },
    [activeMatchId],
  );

  const removePlayer = useCallback(
    async (playerId: Player['id']) => {
      if (activeMatchId) {
        await matchService.removePlayer(activeMatchId, playerId);
      }
    },
    [activeMatchId],
  );

  const reorderPlayers = useCallback(
    async (playersIds: Array<Player['id']>) => {
      if (activeMatchId) {
        await matchService.reorderPlayers(activeMatchId, playersIds);
      }
    },
    [activeMatchId],
  );

  const startMatch = useCallback(async () => {
    await updateMatch({ status: MatchStatus.AWAITING });
  }, [updateMatch]);

  const reopenPlayersJoining = useCallback(async () => {
    await updateMatch({ status: MatchStatus.PLAYERS_JOINING });
  }, [updateMatch]);

  const endMatch = useCallback(async () => {
    if (window.confirm(`Você realmente deseja encerrar o jogo "${activeMatch?.name}"?`)) {
      await updateMatch({ status: MatchStatus.CLOSED });
    }
  }, [activeMatch?.name, updateMatch]);

  const createHand = useCallback(
    async (handData: Pick<Hand, 'cardsPerHand' | 'leadPlayer'>) => {
      if (activeMatchId) {
        await matchService.createHand(activeMatchId, handData);
        await updateMatch({ status: MatchStatus.PLAYERS_BIDDING });
      }
    },
    [activeMatchId, updateMatch],
  );

  const updateHand = useCallback(
    async (handData: Partial<Hand>) => {
      if (activeMatchId && activeHand?.id) {
        await matchService.updateHand(activeMatchId, activeHand?.id, handData);
      }
    },
    [activeMatchId, activeHand?.id],
  );

  const startHand = useCallback(async () => {
    if (activeMatchId && activeHand?.id) {
      await updateMatch({ status: MatchStatus.PLAYING });
    }
  }, [activeMatchId, activeHand?.id, updateMatch]);

  const abortHand = useCallback(async () => {
    if (
      activeMatchId
      && activeHand?.id
      && window.confirm('Você realmente deseja cancelar essa partida?')
    ) {
      await updateMatch({ status: MatchStatus.AWAITING });
      await matchService.destroyHand(activeMatchId, activeHand?.id);
    }
  }, [activeMatchId, activeHand?.id, updateMatch]);

  const updateLog = useCallback(
    async (logId: HandLog['id'], data: Partial<HandLog>) => {
      if (activeMatchId && activeHand?.id) {
        await matchService.updateHandLog(activeMatchId, activeHand.id, logId, data);
      }
    },
    [activeMatchId, activeHand?.id],
  );

  const calculateHandScore = useCallback(
    (bid: number, tricksWon: number) => {
      if (!activeMatch) {
        console.error('Method "calculateHandScore" called without a match.');

        return 0;
      }

      return activeMatch.scoringMode === ScoringMode.STANDARD
        ? calculateStandardScore(bid, tricksWon, activeMatch.zeroBidScores)
        : calculateSimplifiedScore(bid, tricksWon, activeMatch.zeroBidScores);
    },
    [activeMatch],
  );

  useEffect(() => {
    try {
      const unsubscribe = activeMatchId
        ? matchService.connectToMatch(activeMatchId, setActiveMatch)
        : undefined;

      return unsubscribe;
    } catch {
      // The error happens while connecting, so the match is no longer available.
      // eslint-disable-next-line @eslint-react/set-state-in-effect
      setActiveMatchId(undefined);
      alert('Nenhum jogo encontrado!');
    }
  }, [activeMatchId]);

  const value = useMemo<MatchContextProps>(() => {
    return {
      isLoading,
      activeMatch,
      activeMatchHands: activeMatch?.hands ?? [],
      activeMatchPlayers: activeMatch?.players ?? [],
      activeHand,
      recentMatches,
      userMatches,
      findMatchByKey,
      connectToMatch,
      createMatch,
      updateMatch,
      addOfflinePlayer,
      addCurrentUser,
      updatePlayer,
      removePlayer,
      reorderPlayers,
      startMatch,
      reopenPlayersJoining,
      endMatch,
      createHand,
      updateHand,
      startHand,
      abortHand,
      updateLog,
      calculateHandScore,
    };
  }, [
    isLoading,
    activeMatch,
    activeHand,
    recentMatches,
    userMatches,
    findMatchByKey,
    connectToMatch,
    createMatch,
    updateMatch,
    addOfflinePlayer,
    addCurrentUser,
    updatePlayer,
    removePlayer,
    reorderPlayers,
    startMatch,
    reopenPlayersJoining,
    endMatch,
    createHand,
    updateHand,
    startHand,
    abortHand,
    updateLog,
    calculateHandScore,
  ]);

  return <MatchContext value={value}>{children}</MatchContext>;
}

export function useMatch(): MatchContextProps {
  return use(MatchContext);
}
