import { type HandLog, type Player } from '~/models';

export interface Hand {
  cardsPerHand: number;

  createdAt: Date; // stored as ISO date string
  id: string;
  leadPlayer: Player['id'];
  logs: HandLog[];

  playerTurn?: Player['id'];
}
