import MoreVert from '@mui/icons-material/MoreVert';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useState } from 'react';

import { closeHand, reportTricks } from '~/data/matches';
import { biddingOrder } from '~/domain/bidding';
import { canReportOwnTricks } from '~/domain/permissions';
import { isLastHandOfSequence } from '~/domain/players';
import { scoringProblem, tricksWonSum } from '~/domain/reporting';
import { entryScore, isBidHit } from '~/domain/scoring';
import { type Hand, type MatchPlayer, MatchStatus } from '~/domain/types';

import { PlayingCard } from '../../../cards/PlayingCard';
import { NumberPicker } from '../../../components/NumberPicker';
import { PlayerBadge } from '../../../components/PlayerBadge';
import { ScoreValue } from '../../../components/ScoreValue';
import { useAction } from '../../../components/useAction';
import { t } from '../../../i18n/t';
import { type MatchView } from '../types';
import { HandHeader } from './HandHeader';
import { OwnerHandMenu } from './OwnerHandMenu';
import { RecordDialog } from './RecordDialog';

function OwnReport({
  view,
  hand,
  player,
}: {
  hand: Hand;
  player: MatchPlayer;
  view: MatchView;
}): ReactNode {
  const { pending, run } = useAction();
  const [value, setValue] = useState<null | number>(null);

  return (
    <Box sx={{ p: 2, borderRadius: 4, border: 2, borderColor: 'primary.main' }}>
      <Typography variant="h4" component="p">
        {t('scoring.pick')}
      </Typography>
      <NumberPicker
        label={t('scoring.pick')}
        max={hand.cardsPerHand}
        value={value}
        onChange={setValue}
        suit="blue"
      />
      <Button
        variant="contained"
        size="large"
        fullWidth
        disabled={value === null}
        loading={pending}
        onClick={() =>
          value !== null && run(() => reportTricks(view.match.id, hand.id, player.id, value))
        }
      >
        {t('scoring.submit')}
      </Button>
    </Box>
  );
}

function ResultRow({
  view,
  hand,
  player,
}: {
  hand: Hand;
  player: MatchPlayer;
  view: MatchView;
}): ReactNode {
  const { pending, run } = useAction();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [recording, setRecording] = useState(false);
  const entry = hand.entries[player.id];
  const tricksWon = entry?.tricksWon ?? null;
  const score = entryScore(entry, view.match.settings);
  const hit = isBidHit(entry);

  return (
    <ListItem disableGutters divider sx={{ gap: 1.5, py: 1.25 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <PlayerBadge
          player={player}
          isMe={player.id === view.me?.id}
          caption={
            tricksWon === null
              ? t('scoring.pending')
              : hit
                ? t('scoring.hit')
                : t('scoring.missed', { diff: Math.abs((entry?.bid ?? 0) - tricksWon) })
          }
        />
      </Box>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexShrink: 0 }}>
        <PlayingCard
          width={32}
          value={entry?.bid ?? 0}
          suit="orange"
          label={t('bidding.bidOf', { name: player.name, bid: entry?.bid ?? 0 })}
        />
        <PlayingCard
          key={hand.id}
          width={32}
          value={tricksWon ?? ''}
          suit="blue"
          faceDown={tricksWon === null}
          label={
            tricksWon === null
              ? t('scoring.pending')
              : t('scoring.result', { name: player.name, bid: entry?.bid ?? 0, tricks: tricksWon })
          }
          sx={
            hit
              ? {
                  animation: 'none',
                  filter: 'drop-shadow(0 0 6px var(--mui-palette-success-main))',
                }
              : undefined
          }
        />
        <Box sx={{ width: 48, textAlign: 'right' }}>
          {score !== null && <ScoreValue value={score} />}
        </Box>
      </Stack>
      {view.canManage && (
        <>
          <IconButton
            size="small"
            aria-label={`${t('common.more')}: ${player.name}`}
            onClick={(event) => setAnchor(event.currentTarget)}
          >
            <MoreVert fontSize="small" />
          </IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            <MenuItem
              onClick={() => {
                setAnchor(null);
                setRecording(true);
              }}
            >
              {t('scoring.record')}
            </MenuItem>
            <MenuItem
              disabled={tricksWon === null}
              onClick={() => {
                setAnchor(null);
                run(() => reportTricks(view.match.id, hand.id, player.id, null));
              }}
            >
              {t('scoring.clear')}
            </MenuItem>
          </Menu>
          {recording && (
            <RecordDialog
              title={t('scoring.pickFor', { name: player.name })}
              max={hand.cardsPerHand}
              initial={tricksWon}
              pending={pending}
              onClose={() => setRecording(false)}
              onSave={(value) =>
                run(() => reportTricks(view.match.id, hand.id, player.id, value)).then(
                  (ok) => ok && setRecording(false),
                )
              }
            />
          )}
        </>
      )}
    </ListItem>
  );
}

/**
 * Scoring: everyone reports their tricks won at the same time; the owner closes
 * the hand when Σg = r.
 */
export function ScoringPanel({ view, hand }: { hand: Hand; view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const players = biddingOrder(hand)
    .map((playerId) => view.playerById(playerId))
    .filter((player): player is MatchPlayer => !!player);
  const problem = scoringProblem(hand);
  const sum = tricksWonSum(hand);
  const last = isLastHandOfSequence(view.match.settings.cardsSequence, hand.index);
  const canReport = canReportOwnTricks(view.match, hand, view.user?.id);

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <HandHeader hand={hand} title={t('scoring.title')} />
          {canReport && view.me && <OwnReport view={view} hand={hand} player={view.me} />}
          <List disablePadding aria-label={t('scoring.title')}>
            {players.map((player) => (
              <ResultRow key={player.id} view={view} hand={hand} player={player} />
            ))}
          </List>
          <Typography
            variant="body2"
            sx={{
              color: sum > hand.cardsPerHand ? 'error.main' : 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {t('scoring.sum', { sum, tricks: hand.cardsPerHand })}
          </Typography>
          {problem === 'sumMismatch' && (
            <Alert severity="warning">
              {t('scoring.problem.sumMismatch', { sum, tricks: hand.cardsPerHand })}
            </Alert>
          )}
          {view.canManage && (
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <OwnerHandMenu view={view} hand={hand} />
              <Button
                variant="contained"
                size="large"
                disabled={!!problem}
                loading={pending}
                onClick={() =>
                  run(() =>
                    closeHand(
                      view.match.id,
                      hand.id,
                      last ? MatchStatus.CLOSED : MatchStatus.AWAITING,
                    ),
                  )
                }
                sx={{ flex: { xs: 1, sm: 'none' } }}
              >
                {last ? t('scoring.closeLast') : t('scoring.close')}
              </Button>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
