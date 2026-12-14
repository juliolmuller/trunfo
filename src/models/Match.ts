import { type Hand, type Player, type User } from '~/models';

export enum ScoringMode {
  SIMPLIFIED = 'simplified',
  STANDARD = 'standard',
}

export enum BidSumRule {
  FREE = 'free',
  MUST_EQUAL = 'mustEqual',
  MUST_NOT_EQUAL = 'mustNotEqual',
}

export enum MatchStatus {
  AWAITING = 'awaiting',
  CLOSED = 'closed',
  PLAYERS_BIDDING = 'players bidding',
  PLAYERS_JOINING = 'players joining',
  PLAYING = 'playing',
  REPORTING_TRICKS = 'reporting tricks',
}

export interface MatchSettings {
  bidSumRule: BidSumRule;
  scoringMode: ScoringMode;
  zeroBidScores: boolean;
}

export interface Match extends MatchSettings {
  createdAt: Date; // stored as ISO date string
  createdBy: User['id'];
  hands: Hand[];
  id: string;
  key: string;

  name: string;
  players: Player[];
  status: MatchStatus;
}
