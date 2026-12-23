import { type ReactNode } from 'react';

import { MatchStatus } from '~/domain/types';

import { type MatchView } from '../types';
import { AwaitingPanel } from './AwaitingPanel';
import { BiddingPanel } from './BiddingPanel';
import { ClosedPanel } from './ClosedPanel';
import { JoiningPanel } from './JoiningPanel';
import { PlayingPanel } from './PlayingPanel';
import { ScoringPanel } from './ScoringPanel';

/**
 * What the table is doing right now, following the match status. Bidding and
 * scoring start over with each hand, so nothing typed for a canceled hand
 * reaches the one dealt in its place.
 */
export function PhasePanel({ view }: { view: MatchView }): ReactNode {
  const { status } = view.match;
  const hand = view.currentHand;

  switch (status) {
    case MatchStatus.BIDDING:
      return hand ? (
        <BiddingPanel key={hand.id} view={view} hand={hand} />
      ) : (
        <AwaitingPanel view={view} />
      );
    case MatchStatus.CLOSED:
      return <ClosedPanel view={view} />;
    case MatchStatus.PLAYERS_JOINING:
      return <JoiningPanel view={view} />;
    case MatchStatus.PLAYING:
      return hand ? <PlayingPanel view={view} hand={hand} /> : <AwaitingPanel view={view} />;
    case MatchStatus.SCORING:
      return hand ? (
        <ScoringPanel key={hand.id} view={view} hand={hand} />
      ) : (
        <AwaitingPanel view={view} />
      );
    default:
      return <AwaitingPanel view={view} />;
  }
}
