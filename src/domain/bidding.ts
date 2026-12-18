import { BidSumRule, type Hand, type MatchSettings } from './types';

/**
 * The hand's players in bidding order: from the `leadPlayer`, clockwise (seat
 * order).
 */
export function biddingOrder(hand: Pick<Hand, 'leadPlayer' | 'players'>): string[] {
  const start = hand.players.indexOf(hand.leadPlayer);

  if (start < 0) {
    return [...hand.players];
  }

  return [...hand.players.slice(start), ...hand.players.slice(0, start)];
}

/**
 * `Σa`: the sum of the bids submitted so far, optionally leaving one player
 * out.
 */
export function bidSum(hand: Pick<Hand, 'entries'>, exceptPlayerId?: string): number {
  return Object.entries(hand.entries).reduce(
    (sum, [playerId, entry]) => (playerId === exceptPlayerId ? sum : sum + (entry.bid ?? 0)),
    0,
  );
}

/**
 * Whether `bid` is a bid anyone could place in the hand: a whole number from 0
 * to the cards per hand.
 */
export function isValidBid(hand: Pick<Hand, 'cardsPerHand'>, bid: number): boolean {
  return Number.isInteger(bid) && bid >= 0 && bid <= hand.cardsPerHand;
}

export function hasBid(hand: Pick<Hand, 'entries'>, playerId: string): boolean {
  const bid = hand.entries[playerId]?.bid;

  return bid !== null && bid !== undefined;
}

export function allBidsPlaced(hand: Pick<Hand, 'entries' | 'players'>): boolean {
  return hand.players.every((playerId) => hasBid(hand, playerId));
}

/**
 * The player whose turn comes after `playerId`: the next one in bidding order
 * who has not bid yet, skipping bids already submitted. `null` when every
 * player has bid.
 */
export function nextPlayerTurn(
  hand: Pick<Hand, 'entries' | 'leadPlayer' | 'players'>,
  playerId: string,
): null | string {
  const order = biddingOrder(hand);
  const from = order.indexOf(playerId);

  for (let step = 1; step <= order.length; step += 1) {
    const candidate = order[(from + step) % order.length] as string;

    if (candidate !== playerId && !hasBid(hand, candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Whether `playerId` is the last player still to bid in the hand.
 */
export function isLastToBid(hand: Pick<Hand, 'entries' | 'players'>, playerId: string): boolean {
  return hand.players.every((other) => other === playerId || hasBid(hand, other));
}

/**
 * The bids `playerId` may place, given the bids of the others and the match's
 * bid sum rule (docs/rules.md#bid-sum-rule). Always within `0 ≤ a ≤ r`. May be
 * empty under `mustEqual` when earlier bids already exceed `r`.
 */
export function allowedBids(
  hand: Pick<Hand, 'cardsPerHand' | 'entries' | 'players'>,
  settings: Pick<MatchSettings, 'bidSumRule'>,
  playerId: string,
): number[] {
  const tricks = hand.cardsPerHand;
  const others = bidSum(hand, playerId);
  const last = isLastToBid(hand, playerId);
  const range = Array.from({ length: tricks + 1 }, (_, bid) => bid);

  switch (settings.bidSumRule) {
    case BidSumRule.MUST_EQUAL:
      if (last) {
        const forced = tricks - others;

        return forced >= 0 && forced <= tricks ? [forced] : [];
      }

      return range.filter((bid) => others + bid <= tricks);

    case BidSumRule.MUST_NOT_EQUAL:
      return last ? range.filter((bid) => others + bid !== tricks) : range;

    default:
      return range;
  }
}

/**
 * The bids the app fills in by itself under `mustEqual`
 * (docs/decisions.md#d13-answers-to-open-questions): once the bids already
 * placed add up to `r`, every player still to bid must bid 0; and when one
 * player is left, their bid can only be `r − Σa`. Returns the forced bid of
 * each player still to bid, or an empty record while their bids are still open
 * (and under the other rules, or once any tricks are recorded).
 */
export function forcedBids(
  hand: Pick<Hand, 'cardsPerHand' | 'entries' | 'players'>,
  settings: Pick<MatchSettings, 'bidSumRule'>,
): Record<string, number> {
  if (settings.bidSumRule !== BidSumRule.MUST_EQUAL) {
    return {};
  }

  const waiting = hand.players.filter((playerId) => !hasBid(hand, playerId));
  const left = hand.cardsPerHand - bidSum(hand);
  // The security rules fill only hands where no tricks are recorded yet. When
  // the owner recorded some during bidding, everyone bids as usual.
  const untouched = hand.players.every(
    (playerId) => (hand.entries[playerId]?.tricksWon ?? null) === null,
  );

  if (waiting.length === 0 || !untouched || left < 0 || (left > 0 && waiting.length > 1)) {
    return {};
  }

  return Object.fromEntries(waiting.map((playerId) => [playerId, left]));
}

export type BidsProblem = 'missingBids' | 'sumMustEqual' | 'sumMustNotEqual';

/**
 * Why the hand can't move on to `PLAYING` yet, or `null` when every player has
 * bid and the bids follow the bid sum rule.
 */
export function bidsProblem(
  hand: Pick<Hand, 'cardsPerHand' | 'entries' | 'players'>,
  settings: Pick<MatchSettings, 'bidSumRule'>,
): BidsProblem | null {
  if (!allBidsPlaced(hand)) {
    return 'missingBids';
  }

  const sum = bidSum(hand);

  if (settings.bidSumRule === BidSumRule.MUST_EQUAL && sum !== hand.cardsPerHand) {
    return 'sumMustEqual';
  }

  if (settings.bidSumRule === BidSumRule.MUST_NOT_EQUAL && sum === hand.cardsPerHand) {
    return 'sumMustNotEqual';
  }

  return null;
}
