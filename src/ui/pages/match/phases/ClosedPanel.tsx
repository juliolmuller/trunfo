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
 * The column of each place, with the first in the middle. The document keeps
 * them from the first to the third.
 */
const STEP_COLUMNS: Record<number, number> = { 2: 1, 1: 2, 3: 3 };

/**
 * How many times wider than the others a step shared by tied players is.
 */
const SHARED_WIDTH = 1.5;
const STEP_MAX_WIDTH = 140;

/**
 * Who is on a step: a player, or the ones tied there, with their avatars
 * stacked and their names in one sentence.
 */
function StepPlayers({
  narrow,
  place: { rank, rows },
}: {
  narrow: boolean;
  place: PodiumPlace;
}): ReactNode {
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
          // As many as fit on a phone beside the other two steps.
          max={3}
          spacing={size / 3}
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
          fontSize: narrow ? { xs: '0.875rem', sm: '1rem' } : undefined,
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
 * A step of the podium, in two rows shared with the others, so they all stand
 * on the same line however long their texts are. One that nobody reached is
 * empty, and only there to be seen.
 */
function Step({
  narrow,
  place,
  rank,
}: {
  /**
   * Whether a shared step leaves less room to the others.
   */
  narrow: boolean;
  place: PodiumPlace | undefined;
  rank: number;
}): ReactNode {
  const first = rank === 1;

  return (
    <Box
      component="li"
      aria-hidden={place ? undefined : true}
      sx={{
        display: 'grid',
        gridColumn: STEP_COLUMNS[rank],
        gridRow: '1 / span 2',
        // An avatar wider than the step goes past it, without widening it.
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateRows: 'subgrid',
        justifyItems: 'center',
        minWidth: 0,
        animation: `${rise} 600ms ${(3 - rank) * 180}ms both ease-out`,
      }}
    >
      <Stack spacing={1} sx={{ alignItems: 'center', alignSelf: 'end', width: '100%' }}>
        {place && <StepPlayers narrow={narrow} place={place} />}
        <Box
          sx={{
            width: '100%',
            height: STEP_HEIGHTS[rank],
            borderRadius: '12px 12px 0 0',
            bgcolor: first ? 'secondary.main' : 'felt.main',
            color: first ? 'secondary.contrastText' : 'felt.contrastText',
            display: 'grid',
            placeItems: 'center',
            opacity: place ? undefined : 0.45,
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
      </Stack>
      {/* Tied players have the same score, so it shows once. */}
      {place && (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {t('scoreboard.points', { score: formatScore(place.rows[0]?.totalScore ?? 0) })}
        </Typography>
      )}
    </Box>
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
  const steps = [1, 2, 3].map((rank) => {
    const place = places.find((taken) => taken.rank === rank);

    return { place, rank, width: place && place.rows.length > 1 ? SHARED_WIDTH : 1 };
  });
  const widths = steps.reduce((total, step) => total + step.width, 0);
  const columns = steps
    .toSorted((one, other) => STEP_COLUMNS[one.rank]! - STEP_COLUMNS[other.rank]!)
    .map((step) => `minmax(0, ${step.width}fr)`);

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
            <Box
              component="ol"
              // Safari drops the role of a list without markers.
              role="list"
              aria-label={t('closed.podium')}
              sx={{
                display: 'grid',
                gridTemplateColumns: columns.join(' '),
                gridTemplateRows: 'auto auto',
                columnGap: 1.5,
                rowGap: 1,
                listStyle: 'none',
                m: 0,
                p: 0,
                width: '100%',
                maxWidth: widths * STEP_MAX_WIDTH,
              }}
            >
              {steps.map(({ place, rank }) => (
                <Step key={rank} narrow={widths > steps.length} place={place} rank={rank} />
              ))}
            </Box>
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
