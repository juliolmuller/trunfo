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
  player: MatchPlayer;
  /**
   * 1 for the leader. Tied players share a rank.
   */
  rank: number;
  /**
   * `totalScore`: starting score plus the hand scores of every closed hand.
   */
  totalScore: number;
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
 * corrected record is always reflected. Sorted by total score, then by seat.
 */
export function scoreboard(
  players: readonly MatchPlayer[],
  hands: readonly Hand[],
  settings: Pick<MatchSettings, 'zeroBidPoints' | 'zeroBidScores'>,
): ScoreboardRow[] {
  const closed = closedHands(hands);

  const rows = players.map((player) => {
    const handScores: Record<string, null | number> = {};
    let totalScore = player.startingScore;
    let bidsHit = 0;
    let handsPlayed = 0;

    for (const hand of closed) {
      const entry = hand.entries[player.id];
      const score = entryScore(entry, settings);

      handScores[hand.id] = score;

      if (score !== null) {
        totalScore += score;
        handsPlayed += 1;
        bidsHit += isBidHit(entry) ? 1 : 0;
      }
    }

    return { player, totalScore, rank: 0, bidsHit, handsPlayed, handScores };
  });

  rows.sort(
    (first, second) =>
      second.totalScore - first.totalScore || first.player.seat - second.player.seat,
  );

  rows.forEach((row, index) => {
    const previous = rows[index - 1];

    row.rank = previous && previous.totalScore === row.totalScore ? previous.rank : index + 1;
  });

  return rows;
}
