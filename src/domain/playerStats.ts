import { closedHands } from './scoreboard';
import { entryScore, isBidHit, type ZeroBidSettings } from './scoring';
import { type Hand, type MatchPlayer } from './types';

/**
 * How a player's bid turned out. A hit bid of zero is told apart from the other
 * hits, since it scores nothing by default.
 */
export type BidOutcome = 'hit' | 'missed' | 'zeroHit';

export interface PlayerHand {
  bid: number;
  hand: Hand;
  outcome: BidOutcome;
  score: number;
  /**
   * The player's total right after this hand, starting score included.
   */
  totalScore: number;
  tricksWon: number;
}

export interface BidRecord {
  bid: number;
  hits: number;
  times: number;
}

export interface PlayerStats {
  /**
   * The mean hand score, or `null` before the first hand.
   */
  averageScore: null | number;
  /**
   * The highest hand score, the earliest hand first on a tie.
   */
  bestHand: null | PlayerHand;
  /**
   * How often each bid the player placed was hit, from the lowest bid.
   */
  bids: BidRecord[];
  /**
   * Hits in a row up to the last hand played.
   */
  currentStreak: number;
  /**
   * The hands the player was dealt into, in the order they were played.
   */
  hands: PlayerHand[];
  /**
   * The share of bids hit, zero included, from 0 to 1. `null` before the first
   * hand.
   */
  hitRate: null | number;
  /**
   * The most hits in a row.
   */
  longestStreak: number;
  /**
   * Hands in which the player won more tricks than they bid.
   */
  missedOver: number;
  /**
   * Hands in which the player won fewer tricks than they bid.
   */
  missedUnder: number;
  /**
   * The share of bids missed, from 0 to 1. `null` before the first hand.
   */
  missRate: null | number;
  outcomes: Record<BidOutcome, number>;
  /**
   * The sum of the negative hand scores, 0 or below.
   */
  pointsLost: number;
  /**
   * The sum of the positive hand scores.
   */
  pointsWon: number;
  totalScore: number;
  /**
   * The lowest hand score, the earliest hand first on a tie.
   */
  worstHand: null | PlayerHand;
}

/**
 * Where the points of one player in a match come from, computed from the closed
 * hands they were dealt into, so a corrected record is always reflected.
 */
export function playerStats(
  player: Pick<MatchPlayer, 'id' | 'startingScore'>,
  hands: readonly Hand[],
  settings: ZeroBidSettings,
): PlayerStats {
  const stats: PlayerStats = {
    averageScore: null,
    bestHand: null,
    bids: [],
    currentStreak: 0,
    hands: [],
    hitRate: null,
    longestStreak: 0,
    missRate: null,
    missedOver: 0,
    missedUnder: 0,
    outcomes: { hit: 0, zeroHit: 0, missed: 0 },
    pointsLost: 0,
    pointsWon: 0,
    totalScore: player.startingScore,
    worstHand: null,
  };
  const bids = new Map<number, BidRecord>();

  for (const hand of closedHands(hands)) {
    const entry = hand.entries[player.id];
    const score = entryScore(entry, settings);

    if (!entry || entry.bid === null || entry.tricksWon === null || score === null) {
      continue;
    }

    const { bid, tricksWon } = entry;
    const hit = isBidHit(entry);
    const outcome = bidOutcome(bid, tricksWon);

    stats.totalScore += score;
    stats.outcomes[outcome] += 1;
    stats.currentStreak = hit ? stats.currentStreak + 1 : 0;
    stats.longestStreak = Math.max(stats.longestStreak, stats.currentStreak);
    stats.missedOver += tricksWon > bid ? 1 : 0;
    stats.missedUnder += tricksWon < bid ? 1 : 0;
    stats.pointsWon += Math.max(0, score);
    stats.pointsLost += Math.min(0, score);

    const record = bids.get(bid) ?? { bid, hits: 0, times: 0 };

    record.times += 1;
    record.hits += hit ? 1 : 0;
    bids.set(bid, record);

    const played = { bid, hand, outcome, score, totalScore: stats.totalScore, tricksWon };

    stats.hands.push(played);

    if (!stats.bestHand || score > stats.bestHand.score) {
      stats.bestHand = played;
    }

    if (!stats.worstHand || score < stats.worstHand.score) {
      stats.worstHand = played;
    }
  }

  const count = stats.hands.length;

  stats.bids = [...bids.values()].sort((first, second) => first.bid - second.bid);

  if (count > 0) {
    stats.averageScore = (stats.pointsWon + stats.pointsLost) / count;
    stats.hitRate = (stats.outcomes.hit + stats.outcomes.zeroHit) / count;
    stats.missRate = stats.outcomes.missed / count;
  }

  return stats;
}

export function bidOutcome(bid: number, tricksWon: number): BidOutcome {
  if (bid !== tricksWon) {
    return 'missed';
  }

  return bid === 0 ? 'zeroHit' : 'hit';
}
