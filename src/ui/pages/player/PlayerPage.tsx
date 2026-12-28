import ArrowBack from '@mui/icons-material/ArrowBack';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type MouseEvent, type ReactNode, useMemo } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router';

import { useAuth, useConnected, useMatch, useSingleInstance } from '~/data/hooks';
import { playerStats } from '~/domain/playerStats';
import { closedHands, scoreboard, scoreboardPlayers } from '~/domain/scoreboard';
import { type Hand, type Match, type MatchPlayer } from '~/domain/types';

import { EmptyState } from '../../components/EmptyState';
import { PageLoader } from '../../components/PageLoader';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { useIncludeInactive } from '../../components/useIncludeInactive';
import { formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';
import { OtherInstanceDialog } from '../match/OtherInstanceDialog';
import { NotFoundPage } from '../not-found/NotFoundPage';
import { BidsCard } from './BidsCard';
import { BreakdownCard } from './BreakdownCard';
import { EvolutionCard } from './EvolutionCard';
import { NumbersCard } from './NumbersCard';
import { OutcomesCard } from './OutcomesCard';
import { type PlayerPageState } from './playerPageState';

function BackButton({ matchId }: { matchId: string }): ReactNode {
  const navigate = useNavigate();
  const { state } = useLocation() as { state: null | PlayerPageState };

  return (
    <Button
      component={RouterLink}
      to={`/matches/${matchId}`}
      startIcon={<ArrowBack />}
      onClick={(event: MouseEvent) => {
        const newTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

        // Back through the history, the match opens where the person left it.
        if (state?.fromMatch && !newTab) {
          event.preventDefault();
          navigate(-1);
        }
      }}
      sx={{ alignSelf: 'flex-start', ml: -2 }}
    >
      {t('player.back')}
    </Button>
  );
}

function PlayerHeader({
  isMe,
  match,
  player,
  rank,
  totalScore,
}: {
  isMe: boolean;
  match: Match;
  player: MatchPlayer;
  rank: number | undefined;
  totalScore: number;
}): ReactNode {
  const score = formatScore(totalScore);

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <PlayerAvatar person={player} size={72} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
          {match.name}
        </Typography>
        <Typography variant="h2" component="h1" sx={{ overflowWrap: 'anywhere' }}>
          {player.name}
          {isMe && (
            <Typography component="span" sx={{ color: 'text.secondary' }}>
              {` (${t('common.you')})`}
            </Typography>
          )}
        </Typography>
        <Typography sx={{ fontWeight: 600 }}>
          {rank === undefined
            ? t('player.points', { score })
            : t('player.standing', { rank, score })}
        </Typography>
        {!player.active && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('players.left')}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

function PlayerDetails({
  hands,
  isMe,
  match,
  player,
}: {
  hands: Hand[];
  isMe: boolean;
  match: Match;
  player: MatchPlayer;
}): ReactNode {
  const [includeInactive] = useIncludeInactive();
  const stats = useMemo(
    () => playerStats(player, hands, match.settings),
    [hands, match.settings, player],
  );
  // The same place the scoreboard shows, and none for whoever it leaves out.
  const rank = useMemo(
    () =>
      scoreboard(
        scoreboardPlayers(match.players, hands, { includeInactive }),
        hands,
        match.settings,
      ).find((row) => row.player.id === player.id)?.rank,
    [hands, includeInactive, match, player.id],
  );
  const hasHands = stats.hands.length > 0;
  const breakdown = <BreakdownCard hands={hands} played={stats.hands} player={player} />;

  return (
    <>
      <PlayerHeader
        isMe={isMe}
        match={match}
        player={player}
        rank={hasHands ? rank : undefined}
        totalScore={stats.totalScore}
      />
      {hasHands ? (
        <Box
          sx={{
            display: 'grid',
            // The charts and the hands side by side where both fit.
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
            alignItems: 'start',
            gap: 2,
          }}
        >
          <Stack spacing={2}>
            <OutcomesCard settings={match.settings} stats={stats} />
            <EvolutionCard startingScore={player.startingScore} stats={stats} />
            <BidsCard bids={stats.bids} />
            <NumbersCard stats={stats} />
          </Stack>
          {breakdown}
        </Box>
      ) : (
        <>
          <Card>
            <EmptyState title={t('player.empty.title')} body={t('player.empty.body')} />
          </Card>
          {/* Shows where a starting score comes in, before the player's first hand. */}
          {closedHands(hands).length > 0 && breakdown}
        </>
      )}
    </>
  );
}

/**
 * One player in one match: how their points add up, hand by hand, and how well
 * they bid. Anyone who can see the match can see it, live.
 */
export function PlayerPage(): ReactNode {
  const { matchId = '', playerId } = useParams();
  const { user } = useAuth();
  const { match, hands, stale, error } = useMatch(matchId);

  // Whoever looks at a player still has the match open.
  const instance = useSingleInstance(match, user?.id);

  useConnected(match, user === undefined || instance.blocked ? undefined : (user?.id ?? null));

  if (instance.blocked) {
    return <OtherInstanceDialog onUseHere={instance.takeOver} pending={instance.takingOver} />;
  }

  if (error && (!match || !hands)) {
    return <Alert severity="error">{t('match.loadError')}</Alert>;
  }

  if (match === undefined || (match && !hands)) {
    return <PageLoader />;
  }

  if (!match || !hands) {
    return <NotFoundPage title={t('match.notFound.title')} body={t('match.notFound.body')} />;
  }

  const player = match.players.find(({ id }) => id === playerId);

  return (
    <Stack spacing={2}>
      <BackButton matchId={matchId} />
      {error && <Alert severity="error">{t('match.syncError')}</Alert>}
      {stale && (
        <Alert severity="info" variant="outlined">
          {t('app.stale')}
        </Alert>
      )}
      {player ? (
        <PlayerDetails
          hands={hands}
          isMe={player.userId !== null && player.userId === user?.id}
          match={match}
          player={player}
        />
      ) : (
        <NotFoundPage title={t('player.notFound.title')} body={t('player.notFound.body')} />
      )}
    </Stack>
  );
}

export default PlayerPage;
