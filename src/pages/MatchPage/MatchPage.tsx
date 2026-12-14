import { Container, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { type ChangeEvent, type FC, type ReactNode, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { Loading } from '~/components/Loading';
import { useAuth, useMatch } from '~/helpers';
import { type Match, MatchStatus } from '~/models';

import { AwaitingView } from './AwaitingView';
import { ClosedView } from './ClosedView';
import { PlayersBiddingView } from './PlayersBiddingView';
import { PlayersJoiningView } from './PlayersJoiningView';
import { PlayingView } from './PlayingView';
import { ReportingTricksView } from './ReportingTricksView';

const viewByStatusMap: Record<MatchStatus, FC<{ match: Match }>> = {
  [MatchStatus.AWAITING]: AwaitingView,
  [MatchStatus.CLOSED]: ClosedView,
  [MatchStatus.PLAYERS_BIDDING]: PlayersBiddingView,
  [MatchStatus.PLAYERS_JOINING]: PlayersJoiningView,
  [MatchStatus.PLAYING]: PlayingView,
  [MatchStatus.REPORTING_TRICKS]: ReportingTricksView,
};

export function MatchPage(): ReactNode {
  const isAddingUserRef = useRef(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const matchId = useParams().matchId || undefined;
  const matchKey = location.hash?.slice?.(1) || undefined;
  const { activeMatch, addCurrentUser, connectToMatch, updateMatch } = useMatch();
  const ActiveView = useMemo(() => {
    return activeMatch?.status ? viewByStatusMap[activeMatch.status] : (): null => null;
  }, [activeMatch?.status]);
  const smallViews = [MatchStatus.AWAITING, MatchStatus.CLOSED, MatchStatus.PLAYERS_BIDDING];

  function handleChangeStatus(event: ChangeEvent<HTMLInputElement>): void {
    updateMatch({ status: event.target.value as MatchStatus });
  }

  useEffect(() => {
    if (matchId) {
      connectToMatch(matchId);
    }
  }, [connectToMatch, matchId]);

  useEffect(() => {
    if (
      matchKey &&
      matchKey === activeMatch?.key &&
      activeMatch.status === MatchStatus.PLAYERS_JOINING &&
      !isAddingUserRef.current
    ) {
      isAddingUserRef.current = true;
      addCurrentUser();
      navigate(location.pathname, { replace: true });
    }
  }, [activeMatch?.key, addCurrentUser, matchKey, location.pathname, navigate]);

  return (
    <Container maxWidth={smallViews.includes(activeMatch?.status as MatchStatus) ? 'sm' : 'md'}>
      <Stack
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
        direction="row"
      >
        <Typography sx={{ fontWeight: 700 }} variant="h4">
          {activeMatch?.name}
        </Typography>

        {user?.id === activeMatch?.createdBy && (
          <TextField
            label="Status do jogo"
            select
            size="small"
            value={activeMatch?.status}
            onChange={handleChangeStatus}
          >
            <MenuItem value={MatchStatus.PLAYERS_JOINING}>Adicionar jogadores</MenuItem>
            <MenuItem value={MatchStatus.AWAITING}>Aguardando</MenuItem>
            <MenuItem value={MatchStatus.PLAYERS_BIDDING}>Registrar apostas</MenuItem>
            <MenuItem value={MatchStatus.PLAYING}>Em jogo</MenuItem>
            <MenuItem value={MatchStatus.REPORTING_TRICKS}>Registrar resultados</MenuItem>
            <MenuItem value={MatchStatus.CLOSED}>Encerrado</MenuItem>
          </TextField>
        )}
      </Stack>

      {activeMatch ? <ActiveView match={activeMatch} /> : <Loading />}
    </Container>
  );
}
