import {
  child,
  equalTo,
  get,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  update,
} from 'firebase/database';

import { generateAvatar, generateKey } from '~/helpers';
import {
  BidSumRule,
  type Hand,
  type HandLog,
  type Match,
  MatchStatus,
  type Player,
  ScoringMode,
  type User,
} from '~/models';

import { auth, database } from './firebase';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RawData = any;

function toArray<TModel>(
  firebaseObj: object,
  mergeProps?: (model: TModel) => Partial<TModel>,
): TModel[] {
  return Object.entries(firebaseObj ?? {}).map(([id, model]) => {
    const baseModel = { ...(model as TModel), id };

    return { ...baseModel, ...mergeProps?.(baseModel as TModel) };
  });
}

function normalizePlayers(snapshotVal: RawData): Player[] {
  return toArray<Player>(snapshotVal, (player) => ({
    addedAt: new Date(player.addedAt),
  })).sort((p1, p2) =>
    p1.order === p2.order ? Number(p1.addedAt) - Number(p2.addedAt) : p1.order - p2.order,
  );
}

function normalizeLogs(snapshotVal: RawData, hand: Hand, players: Player[]): HandLog[] {
  const logs = toArray<HandLog>(snapshotVal);
  const playersClone = Array.from(players);
  const leadPlayerIndex = players.findIndex((player) => player.id === hand.leadPlayer);
  const playersToShift = playersClone.splice(0, leadPlayerIndex);
  const orderedPlayers = [...playersClone, ...playersToShift];

  return orderedPlayers.map((player) => {
    return logs.find((log) => log.player === player.id)!;
  });
}

function normalizeHands(snapshotVal: RawData, players: Player[]): Hand[] {
  return toArray<Hand>(snapshotVal, (hand) => ({
    createdAt: new Date(hand.createdAt),
    logs: normalizeLogs(hand.logs, hand, players),
  }));
}

function normalizeMatch(matchId: Match['id'], snapshotVal: RawData): Match {
  const players = normalizePlayers(snapshotVal.players);
  const hands = normalizeHands(snapshotVal.hands, players);

  return {
    ...snapshotVal,
    id: matchId,
    createdAt: new Date(snapshotVal.createdAt),
    players,
    hands,
  };
}

function connectToMatch(matchId: Match['id'], eventHandler: (match: Match) => void): () => void {
  const matchRef = ref(database, `matches/${matchId}`);

  return onValue(matchRef, (snapshot) => {
    const rawValue = snapshot.val();

    if (!rawValue) {
      throw new Error(`Unable to connect to match with ID ${matchId}`);
    }

    const normalizedMatch = normalizeMatch(matchId, rawValue);

    eventHandler(normalizedMatch);
  });
}

async function findMatchByKey(matchKey: Match['key']): Promise<Match['id']> {
  const matchesRef = ref(database, 'matches');
  const matchesQuery = query(matchesRef, orderByChild('key'), equalTo(matchKey));
  const snapshot = await get(matchesQuery);
  const value = snapshot.val();
  const error = new Error(`Unable to connect to match with key ${matchKey}`);

  if (!value) {
    throw error;
  }

  const matches = Object.entries(value).map(([matchId, rawValue]) =>
    normalizeMatch(matchId, rawValue),
  );

  for (const { id, status } of matches) {
    if (status === MatchStatus.PLAYERS_JOINING) {
      return id;
    }
  }

  throw error;
}

async function createMatch(props: Partial<Omit<Match, 'id'>>): Promise<Match['id']> {
  const { key, name, ...rest } = props;
  const matchKey = key || generateKey();
  const matchName = name || `Jogo ${matchKey}`;
  const matchesRef = ref(database, 'matches');
  const thenable = await push(matchesRef, {
    name: matchName,
    scoringMode: ScoringMode.STANDARD,
    bidSumRule: BidSumRule.FREE,
    zeroBidScores: false,
    key: matchKey,
    createdAt: new Date().toISOString(),
    createdBy: auth.currentUser?.uid,
    status: MatchStatus.PLAYERS_JOINING,
    players: [], // ignored by firebase
    hands: [], // ignored by firebase
    ...rest,
  });

  return thenable.key as Match['id'];
}

async function updateMatch(matchId: Match['id'], props: Partial<Omit<Match, 'id'>>): Promise<void> {
  if ('createdAt' in props) {
    props.createdAt = new Date().toISOString() as unknown as Date;
  }

  await update(ref(database, `matches/${matchId}`), props);
}

async function addOfflinePlayer(matchId: Match['id'], playerName: string): Promise<Player['id']> {
  const thenable = await push(ref(database, `matches/${matchId}/players`), {
    addedAt: new Date().toISOString(),
    avatar: generateAvatar(playerName),
    name: playerName,
    order: 9999,
  });

  return thenable.key as Player['id'];
}

async function addSignedUser(matchId: Match['id'], user: User): Promise<Player['id']> {
  const thenable = await push(ref(database, `matches/${matchId}/players`), {
    addedAt: new Date().toISOString(),
    avatar: user.avatar,
    name: user.name,
    userId: user.id,
    order: 9999,
  });

  return thenable.key as Player['id'];
}

async function updatePlayer(
  matchId: Match['id'],
  playerId: Player['id'],
  props: Partial<Omit<Player, 'id' | 'userId'>>,
): Promise<void> {
  if ('addedAt' in props) {
    props.addedAt = new Date().toISOString() as unknown as Date;
  }

  await update(ref(database, `matches/${matchId}/players/${playerId}`), props);
}

async function removePlayer(matchId: Match['id'], playerId: Player['id']): Promise<void> {
  await remove(ref(database, `matches/${matchId}/players/${playerId}`));
}

async function reorderPlayers(
  matchId: Match['id'],
  playersIds: Array<Player['id']>,
): Promise<void> {
  const playersRef = ref(database, `matches/${matchId}/players`);

  await Promise.all(
    playersIds.map(async (id, index) => {
      await update(child(playersRef, id), { order: index + 1 });
    }),
  );
}

async function createHand(
  matchId: Match['id'],
  { leadPlayer, cardsPerHand }: Pick<Hand, 'cardsPerHand' | 'leadPlayer'>,
): Promise<Hand['id']> {
  const matchRef = ref(database, `matches/${matchId}`);
  const thenable = await push(child(matchRef, 'hands'), {
    createdAt: new Date().toISOString(),
    playerTurn: null, // ignored by firebase
    leadPlayer,
    cardsPerHand,
  });

  const playersSnapshot = await get(child(matchRef, 'players'));
  const players = normalizePlayers(playersSnapshot.val());

  await Promise.all(
    players.map(({ id }) => {
      return push(child(matchRef, `hands/${thenable.key}/logs`), {
        player: id,
        bid: 0,
        tricksWon: 0,
      });
    }),
  );

  return thenable.key as Hand['id'];
}

async function updateHand(
  matchId: Match['id'],
  handId: Hand['id'],
  props: Partial<Omit<Hand, 'id'>>,
): Promise<void> {
  if ('createdAt' in props) {
    props.createdAt = new Date().toISOString() as unknown as Date;
  }

  await update(ref(database, `matches/${matchId}/hands/${handId}`), props);
}

async function destroyHand(matchId: Match['id'], handId: Hand['id']): Promise<void> {
  await remove(ref(database, `matches/${matchId}/hands/${handId}`));
}

async function updateHandLog(
  matchId: Match['id'],
  handId: Hand['id'],
  logId: HandLog['id'],
  props: Partial<Omit<HandLog, 'id'>>,
): Promise<void> {
  if ('createdAt' in props) {
    props.createdAt = new Date().toISOString() as unknown as Date;
  }

  await update(ref(database, `matches/${matchId}/hands/${handId}/logs/${logId}`), props);
}

export const matchService = {
  connectToMatch,
  findMatchByKey,
  createMatch,
  updateMatch,
  addOfflinePlayer,
  addSignedUser,
  updatePlayer,
  removePlayer,
  reorderPlayers,
  createHand,
  updateHand,
  destroyHand,
  updateHandLog,
};
