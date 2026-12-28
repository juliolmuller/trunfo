import { entryScore, isBidHit } from './scoring';
import { type Hand, type MatchPlayer, type MatchSettings } from './types';

export interface ScoreboardRow {
  bidsHit: number;
  /**
   * The player's score in each closed hand, by hand id. `null` if they were not
   * dealt in.
   */
  handScores: Record<string, null | number>;
  handsPlayed: number;
  /**
   * Hands with a score of zero or more.
   */
  handsWithoutLoss: number;
  player: MatchPlayer;
  /**
   * 1 for the leader. Players still tied after every tiebreaker share a rank,
   * and the next player has the rank right after it.
   */
  rank: number;
  /**
   * The sum of the player's bids over the hands they played.
   */
  totalBid: number;
  /**
   * `totalScore`: starting score plus the hand scores of every closed hand.
   */
  totalScore: number;
  /**
   * The tricks the player won over the hands they played.
   */
  totalTricksWon: number;
}

/**
 * What tells players with the same total score apart, in the order it applies.
 * For each one, the higher value goes ahead (docs/rules.md#tiebreakers).
 */
export const TIEBREAKERS = [
  'handsPlayed',
  'handsWithoutLoss',
  'totalBid',
  'totalTricksWon',
] as const satisfies ReadonlyArray<keyof ScoreboardRow>;

export type Tiebreaker = (typeof TIEBREAKERS)[number];

/**
 * Negative when the first row goes ahead, and 0 when they are tied even after
 * every tiebreaker.
 */
function compareRows(first: ScoreboardRow, second: ScoreboardRow): number {
  for (const key of ['totalScore', ...TIEBREAKERS] as const) {
    if (first[key] !== second[key]) {
      return second[key] - first[key];
    }
  }

  return 0;
}

/**
 * One place on the podium, with everyone who shares it.
 */
export interface PodiumPlace {
  rank: number;
  rows: ScoreboardRow[];
}

/**
 * Closed hands, in the order they were played.
 */
export function closedHands(hands: readonly Hand[]): Hand[] {
  return hands
    .filter((hand) => hand.closedAt !== null)
    .sort((first, second) => first.index - second.index);
}

/**
 * The players the scoreboard lists: everyone at the table. With
 * `includeInactive`, also anyone who left after being dealt into a hand, open
 * or closed, so they show as having left (docs/decisions.md, D13). Ranks are
 * computed among these only.
 */
export function scoreboardPlayers(
  players: readonly MatchPlayer[],
  hands: ReadonlyArray<Pick<Hand, 'players'>>,
  { includeInactive = true }: { includeInactive?: boolean } = {},
): MatchPlayer[] {
  const dealtIn = new Set(hands.flatMap((hand) => hand.players));

  return players.filter((player) => player.active || (includeInactive && dealtIn.has(player.id)));
}

/**
 * The match scoreboard, computed from the recorded bids and tricks won, so a
 * corrected record is always reflected. Sorted by total score, then by the
 * tiebreakers, then by seat.
 */
export function scoreboard(
  players: readonly MatchPlayer[],
  hands: readonly Hand[],
  settings: Pick<MatchSettings, 'zeroBidPoints' | 'zeroBidScores'>,
): ScoreboardRow[] {
  const closed = closedHands(hands);

  const rows = players.map((player) => {
    const row: ScoreboardRow = {
      bidsHit: 0,
      handScores: {},
      handsPlayed: 0,
      handsWithoutLoss: 0,
      player,
      rank: 0,
      totalBid: 0,
      totalScore: player.startingScore,
      totalTricksWon: 0,
    };

    for (const hand of closed) {
      const entry = hand.entries[player.id];
      const score = entryScore(entry, settings);

      row.handScores[hand.id] = score;

      if (score !== null) {
        row.totalScore += score;
        row.handsPlayed += 1;
        row.handsWithoutLoss += score >= 0 ? 1 : 0;
        row.bidsHit += isBidHit(entry) ? 1 : 0;
        row.totalBid += entry?.bid ?? 0;
        row.totalTricksWon += entry?.tricksWon ?? 0;
      }
    }

    return row;
  });

  rows.sort(
    (first, second) => compareRows(first, second) || first.player.seat - second.player.seat,
  );

  rows.forEach((row, index) => {
    const previous = rows[index - 1];

    if (!previous) {
      row.rank = 1;
    } else {
      row.rank = compareRows(previous, row) === 0 ? previous.rank : previous.rank + 1;
    }
  });

  return rows;
}

/**
 * The first three places of a scoreboard, from the first. Tied players share
 * one, so more than three players can be on the podium. A place nobody reached
 * is left out.
 */
export function podium(rows: readonly ScoreboardRow[]): PodiumPlace[] {
  return [1, 2, 3]
    .map((rank) => ({ rank, rows: rows.filter((row) => row.rank === rank) }))
    .filter((place) => place.rows.length > 0);
}
