import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditOutlined from '@mui/icons-material/EditOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation, useParams } from 'react-router';

import { handStats, neighborHands } from '~/domain/handStats';
import { canManage } from '~/domain/permissions';
import { closedHands } from '~/domain/scoreboard';
import { type Hand, type Match } from '~/domain/types';

import { EmptyState } from '../../components/EmptyState';
import { OutcomesCard } from '../../components/stats/OutcomesCard';
import { TrumpColorLabel } from '../../components/TrumpColorLabel';
import { useDialog } from '../../components/useDialog';
import { formatDateTime, formatPercent } from '../../i18n/format';
import { t, tp } from '../../i18n/t';
import { ignoreHeldEnter } from '../../keyboard/ignoreHeldEnter';
import { KeyboardProvider } from '../../keyboard/KeyboardProvider';
import { MatchSubpage } from '../match/MatchSubpage';
import { PlayerLinks } from '../match/PlayerLink';
import { type SubpageState } from '../match/subpageState';
import { NotFoundPage } from '../not-found/NotFoundPage';
import { EditHandDialog } from './EditHandDialog';
import { HandNumbersCard } from './HandNumbersCard';
import { ResultsCard } from './ResultsCard';
import { ScoresCard } from './ScoresCard';
import { StandingsCard } from './StandingsCard';
import { TableBidsCard } from './TableBidsCard';

/**
 * Opens the hand before or after this one, in its place in the history, so
 * going back still returns to where the first one was opened from.
 */
function NeighborButton({
  children,
  hand,
  label,
  matchId,
}: {
  children: ReactNode;
  hand: Hand | null;
  label: string;
  matchId: string;
}): ReactNode {
  const { state } = useLocation() as { state: null | SubpageState };

  return hand ? (
    <IconButton
      component={RouterLink}
      to={`/matches/${matchId}/hands/${hand.id}`}
      replace
      state={state}
      aria-label={label}
      sx={{ width: 48, height: 48 }}
    >
      {children}
    </IconButton>
  ) : (
    <IconButton disabled aria-label={label} sx={{ width: 48, height: 48 }}>
      {children}
    </IconButton>
  );
}

function HandHeader({
  hand,
  hands,
  match,
}: {
  hand: Hand;
  hands: readonly Hand[];
  match: Match;
}): ReactNode {
  const { next, previous } = neighborHands(hand, hands);

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
          {match.name}
        </Typography>
        <Typography variant="h2" component="h1">
          {t('match.handLabel', { number: hand.index + 1 })}
        </Typography>
        <Typography sx={{ fontWeight: 600 }}>
          {tp('match.cardsPerHand', hand.cardsPerHand)}
        </Typography>
        {hand.trumpColor && <TrumpColorLabel color={hand.trumpColor} />}
        {hand.closedAt && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {formatDateTime(hand.closedAt)}
          </Typography>
        )}
      </Box>
      {closedHands(hands).length > 1 && (
        <Stack direction="row">
          <NeighborButton hand={previous} label={t('hand.previous')} matchId={match.id}>
            <ChevronLeft />
          </NeighborButton>
          <NeighborButton hand={next} label={t('hand.next')} matchId={match.id}>
            <ChevronRight />
          </NeighborButton>
        </Stack>
      )}
    </Stack>
  );
}

function HandDetails({
  editable,
  hand,
  hands,
  match,
}: {
  editable: boolean;
  hand: Hand;
  hands: readonly Hand[];
  match: Match;
}): ReactNode {
  const stats = useMemo(
    () => handStats(hand, hands, match.players, match.settings),
    [hand, hands, match],
  );
  const dialogs = useDialog<'edit'>();
  // The hand as it was when the dialog opened: corrections are checked against
  // it, so one saved meanwhile elsewhere is refused instead of overwritten.
  const [editing, setEditing] = useState<Hand | null>(null);
  const from = useMemo<SubpageState>(
    () => ({ from: 'hand', handId: hand.id, number: hand.index + 1 }),
    [hand.id, hand.index],
  );

  return (
    <PlayerLinks from={from} matchId={match.id}>
      <HandHeader hand={hand} hands={hands} match={match} />
      <Box
        sx={{
          display: 'grid',
          // The charts and the tables side by side where both fit.
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
          alignItems: 'start',
          gap: 2,
        }}
      >
        <Stack spacing={2}>
          <ResultsCard hand={hand} results={stats.results}>
            {editable && (
              <Button
                startIcon={<EditOutlined />}
                onClick={() => {
                  setEditing(hand);
                  dialogs.open('edit');
                }}
                onKeyDown={ignoreHeldEnter}
                sx={{ mt: 1 }}
              >
                {t('history.edit')}
              </Button>
            )}
          </ResultsCard>
          <StandingsCard
            first={neighborHands(hand, hands).previous === null}
            hand={hand}
            results={stats.results}
          />
        </Stack>
        <Stack spacing={2}>
          <OutcomesCard
            formatCount={(count) => tp('hand.players', count)}
            hitRate={stats.hitRate}
            labels={{
              hit: t('hand.outcomes.hit'),
              zeroHit: t('hand.outcomes.zeroHit'),
              missed: t('hand.outcomes.missed'),
            }}
            outcomes={stats.outcomes}
            settings={match.settings}
          >
            {stats.matchHitRate !== null && closedHands(hands).length > 1 && (
              <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
                {t('hand.outcomes.match', { rate: formatPercent(stats.matchHitRate) })}
              </Typography>
            )}
          </OutcomesCard>
          <TableBidsCard bidSum={stats.bidSum} tricks={hand.cardsPerHand} />
          <ScoresCard results={stats.results} />
          <HandNumbersCard stats={stats} />
        </Stack>
      </Box>
      {dialogs.dialog === 'edit' && editing && (
        <EditHandDialog
          match={match}
          hand={editing}
          onClose={dialogs.close}
          closer={dialogs.closer}
        />
      )}
    </PlayerLinks>
  );
}

/**
 * One closed hand of a match: what each player did, and how it went for the
 * table.
 */
export function HandPage(): ReactNode {
  const { handId } = useParams();

  return (
    <KeyboardProvider>
      <MatchSubpage>
        {({ hands, match, user }) => {
          const hand = hands.find(({ id }) => id === handId);

          if (!hand) {
            return <NotFoundPage title={t('hand.notFound.title')} body={t('hand.notFound.body')} />;
          }

          if (hand.closedAt === null) {
            return (
              <Card>
                <EmptyState title={t('hand.open.title')} body={t('hand.open.body')} />
              </Card>
            );
          }

          return (
            <HandDetails
              // Another hand starts anew, without a correction left open.
              key={hand.id}
              editable={canManage(match, user?.id)}
              hand={hand}
              hands={hands}
              match={match}
            />
          );
        }}
      </MatchSubpage>
    </KeyboardProvider>
  );
}

export default HandPage;
