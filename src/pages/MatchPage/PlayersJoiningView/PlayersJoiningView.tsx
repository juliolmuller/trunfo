import { type ReactNode } from 'react';

import { useAuth } from '~/helpers';
import { type Match } from '~/models';

import { AwaitingView as PlayersJoiningGeneralView } from '../AwaitingView';
import { PlayersJoiningAdminView } from './AdminView';

export interface PlayersJoiningViewProps {
  match: Match;
}

export function PlayersJoiningView({ match }: PlayersJoiningViewProps): ReactNode {
  const { user } = useAuth();

  return match.createdBy === user?.id ? (
    <PlayersJoiningAdminView match={match} />
  ) : (
    <PlayersJoiningGeneralView match={match} />
  );
}
