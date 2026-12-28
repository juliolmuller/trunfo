import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import AvatarGroup from '@mui/material/AvatarGroup';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import { keyframes } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { reopenMatch, StaleHandError } from '~/data/matches';
import { hasResults } from '~/domain/permissions';
import { podium, type PodiumPlace, scoreboard, scoreboardPlayers } from '~/domain/scoreboard';

import { EmptyState } from '../../../components/EmptyState';
import { PlayerAvatar } from '../../../components/PlayerAvatar';
import { useAction } from '../../../components/useAction';
import { formatList, formatScore } from '../../../i18n/format';
import { t } from '../../../i18n/t';
import { ScoreboardPanel } from '../ScoreboardPanel';
import { type MatchView } from '../types';

const rise = keyframes`
  from { opacity: 0; transform: translateY(24px); }
`;

const STEP_HEIGHTS: Record<number, number> = { 1: 96, 2: 68, 3: 48 };

/**
 * Where each place goes from left to right, with the first in the middle. The
 * document keeps them from the first to the third.
 */
const STEP_ORDER: Record<number, number> = { 2: 1, 1: 2, 3: 3 };

/**
 * Who is on a step: a player, or the ones tied there, with their avatars
 * stacked and their names in one sentence.
 */
function StepPlayers({ place: { rank, rows } }: { place: PodiumPlace }): ReactNode {
  const first = rank === 1;
  const tied = rows.length > 1;
  const size = (first ? 80 : 60) * (tied ? 0.8 : 1);
  const borderColor = first ? 'secondary.main' : 'divider';
  const avatars = rows.map(({ player }) => (
    <PlayerAvatar
      key={player.id}
      person={player}
      size={size}
      sx={tied ? undefined : { border: 3, borderColor }}
    />
  ));

  return (
    <Stack spacing={1} sx={{ alignItems: 'center', width: '100%' }}>
      {tied ? (
        <AvatarGroup
          aria-hidden
          // The third step is the one with the least room on a phone.
          max={rank === 3 ? 3 : 4}
          spacing={size / 4}
          slotProps={{
            surplus: {
              sx: {
                width: size,
                height: size,
                fontSize: size * 0.4,
                fontWeight: 700,
                bgcolor: 'felt.dark',
                color: 'felt.contrastText',
              },
            },
          }}
          sx={{ '& .MuiAvatar-root': { borderColor: 'background.paper' } }}
        >
          {avatars}
        </AvatarGroup>
      ) : (
        avatars
      )}
      <Typography
        sx={{
          fontWeight: 700,
          maxWidth: '100%',
          ...(tied
            ? { lineHeight: 1.3, overflowWrap: 'anywhere', textWrap: 'balance' }
            : { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
        }}
      >
        {formatList(rows.map(({ player }) => player.name))}
      </Typography>
    </Stack>
  );
}

/**
 * A place on the podium. A step shared by tied players is twice as wide.
 */
function Step({ place }: { place: PodiumPlace }): ReactNode {
  const { rank, rows } = place;
  const first = rank === 1;
  const tied = rows.length > 1;

  return (
    <Stack
      component="li"
      spacing={1}
      sx={{
        alignItems: 'center',
        flex: tied ? 2 : 1,
        maxWidth: tied ? 280 : 140,
        minWidth: 0,
        order: STEP_ORDER[rank],
        animation: `${rise} 600ms ${(3 - rank) * 180}ms both ease-out`,
      }}
    >
      <StepPlayers place={place} />
      <Box
        sx={{
          width: '100%',
          height: STEP_HEIGHTS[rank],
          borderRadius: '12px 12px 0 0',
          bgcolor: first ? 'secondary.main' : 'felt.main',
          color: first ? 'secondary.contrastText' : 'felt.contrastText',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Typography
          variant="numeral"
          sx={{ fontSize: first ? '2rem' : '1.5rem' }}
          aria-label={t('scoreboard.rankLabel', { rank })}
        >
          {rank}º
        </Typography>
      </Box>
      {/* Tied players have the same score, so it shows once. */}
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {t('scoreboard.points', { score: formatScore(rows[0]?.totalScore ?? 0) })}
      </Typography>
    </Stack>
  );
}

/**
 * A match closed before any hand was: there is nothing to rank, and its owner
 * can reopen it, in case they closed it by mistake.
 */
function NoResults({ view: { isOwner, match } }: { view: MatchView }): ReactNode {
  const { pending, run } = useAction();

  return (
    <Card>
      <EmptyState
        title={t('closed.empty.title')}
        body={t('closed.empty.body')}
        action={
          isOwner && (
            <>
              <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 360 }}>
                {t(match.currentHandId ? 'closed.reopen.hintDiscard' : 'closed.reopen.hint')}
              </Typography>
              <Button
                variant="contained"
                startIcon={<ReplayOutlined />}
                loading={pending}
                onClick={() =>
                  run(() => reopenMatch(match.id, match.currentHandId), {
                    error: (error) =>
                      error instanceof StaleHandError
                        ? t('closed.reopen.stale')
                        : t('match.actionError'),
                  })
                }
              >
                {t('closed.reopen')}
              </Button>
            </>
          )
        }
      />
    </Card>
  );
}

/**
 * The end of the match: the winner, or the tie for the lead, a podium of who
 * was still at the table and, below it, the final scoreboard.
 */
function Results({ view }: { view: MatchView }): ReactNode {
  const { hands, match } = view;
  const players = scoreboardPlayers(match.players, hands, { includeInactive: false });
  const places = podium(scoreboard(players, hands, match.settings));
  const leaders = places[0]?.rows ?? [];
  const [leader] = leaders;
  const shared = places.some((place) => place.rows.length > 1);

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
          <Stack spacing={0.5}>
            <Typography variant="h2" component="h2">
              {t('closed.title')}
            </Typography>
            {leader && (
              <Typography sx={{ color: 'text.secondary' }}>
                {leaders.length > 1
                  ? t('closed.tie', { score: formatScore(leader.totalScore) })
                  : t('closed.winner', {
                      name: leader.player.name,
                      score: formatScore(leader.totalScore),
                    })}
              </Typography>
            )}
          </Stack>
          {leader && (
            <Stack
              component="ol"
              // Safari drops the role of a list without markers.
              role="list"
              direction="row"
              spacing={1.5}
              useFlexGap
              aria-label={t('closed.podium')}
              sx={{
                alignItems: 'flex-end',
                justifyContent: 'center',
                listStyle: 'none',
                m: 0,
                p: 0,
                width: '100%',
                maxWidth: shared ? 560 : 420,
              }}
            >
              {places.map((place) => (
                <Step key={place.rank} place={place} />
              ))}
              {/* Two players: the empty third place keeps the first in the
                  middle. A shared step needs that width on a phone instead. */}
              {places.length === 2 && !shared && (
                <Box
                  component="li"
                  aria-hidden
                  sx={{ flex: 1, maxWidth: 140, order: STEP_ORDER[3] }}
                />
              )}
            </Stack>
          )}
        </Stack>
      </CardContent>
      <Divider />
      {/* Narrow enough for the eye to go from a name to its score. */}
      <Box sx={{ maxWidth: 720, mx: 'auto' }}>
        <ScoreboardPanel view={view} embedded />
      </Box>
    </Card>
  );
}

export function ClosedPanel({ view }: { view: MatchView }): ReactNode {
  return hasResults(view.match) ? <Results view={view} /> : <NoResults view={view} />;
}
