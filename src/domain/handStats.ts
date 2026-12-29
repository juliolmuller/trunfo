import { bidSum } from './bidding';
import { type BidOutcome, bidOutcome } from './playerStats';
import { closedHands, scoreboard } from './scoreboard';
import { entryScore, isBidHit, type ZeroBidSettings } from './scoring';
import { type Hand, type MatchPlayer } from './types';

/**
 * What one player did in a hand, and where it left them among the players of
 * that hand.
 */
export interface HandResult {
  bid: number;
  outcome: BidOutcome;
  player: MatchPlayer;
  /**
   * The player's rank right before the hand, or `null` if it was their first.
   */
  previousRank: null | number;
  /**
   * The player's rank right after the hand.
   */
  rank: number;
  score: number;
  /**
   * The player's total right after the hand, starting score included.
   */
  totalScore: number;
  tricksWon: number;
}

export interface HandStats {
  /**
   * The mean hand score, or `null` without results.
   */
  averageScore: null | number;
  /**
   * `Σa`: the sum of the bids.
   */
  bidSum: number;
  /**
   * Whole minutes from the deal to the close, or `null` while it is open.
   */
  durationMinutes: null | number;
  /**
   * The share of bids hit in the hand, zero included, from 0 to 1. `null`
   * without results.
   */
  hitRate: null | number;
  /**
   * The same share over every closed hand of the match, this one included.
   */
  matchHitRate: null | number;
  /**
   * How many players won more tricks than they bid.
   */
  missedOver: number;
  /**
   * How many players won fewer tricks than they bid.
   */
  missedUnder: number;
  outcomes: Record<BidOutcome, number>;
  /**
   * The sum of the negative hand scores, 0 or below.
   */
  pointsLost: number;
  /**
   * The sum of the positive hand scores.
   */
  pointsWon: number;
  /**
   * Everyone dealt into the hand, in seat order.
   */
  results: HandResult[];
}

/**
 * How a closed hand went for the whole table, computed from the recorded bids
 * and tricks won, so a corrected record is always reflected. The ranks are
 * those of the time, among the players dealt into the hand: later hands, and
 * whoever wasn't at the table, don't count.
 */
export function handStats(
  hand: Hand,
  hands: readonly Hand[],
  players: readonly MatchPlayer[],
  settings: ZeroBidSettings,
): HandStats {
  const closed = closedHands(hands);
  const earlier = closed.filter(({ index }) => index < hand.index);
  const dealtIn = players.filter(({ id }) => hand.players.includes(id));
  const before = new Map(scoreboard(dealtIn, earlier, settings).map((row) => [row.player.id, row]));
  const after = new Map(
    scoreboard(dealtIn, [...earlier, hand], settings).map((row) => [row.player.id, row]),
  );
  const stats: HandStats = {
    averageScore: null,
    bidSum: bidSum(hand),
    durationMinutes: hand.closedAt
      ? Math.max(0, Math.round((hand.closedAt.getTime() - hand.createdAt.getTime()) / 60_000))
      : null,
    hitRate: null,
    matchHitRate: hitRate(closed),
    missedOver: 0,
    missedUnder: 0,
    outcomes: { hit: 0, zeroHit: 0, missed: 0 },
    pointsLost: 0,
    pointsWon: 0,
    results: [],
  };

  for (const playerId of hand.players) {
    const entry = hand.entries[playerId];
    const score = entryScore(entry, settings);
    const row = after.get(playerId);
    const previous = before.get(playerId);

    if (!row || !entry || entry.bid === null || entry.tricksWon === null || score === null) {
      continue;
    }

    const { bid, tricksWon } = entry;
    const outcome = bidOutcome(bid, tricksWon);

    stats.outcomes[outcome] += 1;
    stats.missedOver += tricksWon > bid ? 1 : 0;
    stats.missedUnder += tricksWon < bid ? 1 : 0;
    stats.pointsWon += Math.max(0, score);
    stats.pointsLost += Math.min(0, score);
    stats.results.push({
      bid,
      outcome,
      player: row.player,
      previousRank: previous && previous.handsPlayed > 0 ? previous.rank : null,
      rank: row.rank,
      score,
      totalScore: row.totalScore,
      tricksWon,
    });
  }

  if (stats.results.length > 0) {
    stats.averageScore = (stats.pointsWon + stats.pointsLost) / stats.results.length;
    stats.hitRate = (stats.outcomes.hit + stats.outcomes.zeroHit) / stats.results.length;
  }

  return stats;
}

/**
 * The closed hands right before and right after one, if any.
 */
export function neighborHands(
  hand: Pick<Hand, 'id'>,
  hands: readonly Hand[],
): { next: Hand | null; previous: Hand | null } {
  const closed = closedHands(hands);
  const position = closed.findIndex(({ id }) => id === hand.id);

  if (position < 0) {
    return { next: null, previous: null };
  }

  return { next: closed[position + 1] ?? null, previous: closed[position - 1] ?? null };
}

function hitRate(hands: readonly Hand[]): null | number {
  const entries = hands
    .flatMap((hand) => hand.players.map((playerId) => hand.entries[playerId]))
    .filter((entry) => !!entry && entry.bid !== null && entry.tricksWon !== null);

  return entries.length > 0 ? entries.filter(isBidHit).length / entries.length : null;
}
