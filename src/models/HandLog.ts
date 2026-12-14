import { type Player } from '~/models';

export interface HandLog {
  bid: number;

  id: string;
  player: Player['id'];
  tricksWon: number;
}
