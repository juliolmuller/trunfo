import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useMemo } from 'react';
import { useParams } from 'react-router';

import { playerStats } from '~/domain/playerStats';
import { closedHands, scoreboard, scoreboardPlayers } from '~/domain/scoreboard';
import { type Hand, type Match, type MatchPlayer } from '~/domain/types';

import { EmptyState } from '../../components/EmptyState';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { OutcomesCard } from '../../components/stats/OutcomesCard';
import { useIncludeInactive } from '../../components/useIncludeInactive';
import { formatScore } from '../../i18n/format';
import { t, tp } from '../../i18n/t';
import { MatchSubpage } from '../match/MatchSubpage';
import { NotFoundPage } from '../not-found/NotFoundPage';
import { BidsCard } from './BidsCard';
import { BreakdownCard } from './BreakdownCard';
import { EvolutionCard } from './EvolutionCard';
import { NumbersCard } from './NumbersCard';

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
            <OutcomesCard
              formatCount={(count) => tp('player.hands', count)}
              hitRate={stats.hitRate}
              labels={{
                hit: t('player.outcomes.hit'),
                zeroHit: t('player.outcomes.zeroHit'),
                missed: t('player.outcomes.missed'),
              }}
              outcomes={stats.outcomes}
              settings={match.settings}
            />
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
  const { playerId } = useParams();

  return (
    <MatchSubpage>
      {({ hands, match, user }) => {
        const player = match.players.find(({ id }) => id === playerId);

        return player ? (
          <PlayerDetails
            hands={hands}
            isMe={player.userId !== null && player.userId === user?.id}
            match={match}
            player={player}
          />
        ) : (
          <NotFoundPage title={t('player.notFound.title')} body={t('player.notFound.body')} />
        );
      }}
    </MatchSubpage>
  );
}

export default PlayerPage;
