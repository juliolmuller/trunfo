import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { closeHand, reportTricks } from '~/data/matches';
import { biddingOrder } from '~/domain/bidding';
import { canReportOwnTricks } from '~/domain/permissions';
import {
  hasReported,
  nextToReport,
  scoringProblem,
  stepToReport,
  tricksWonSum,
} from '~/domain/reporting';
import { entryScore, isBidHit } from '~/domain/scoring';
import { type Hand, type MatchPlayer } from '~/domain/types';

import { PlayingCard } from '../../../cards/PlayingCard';
import { BELOW_END_OF_ROW } from '../../../components/menuPosition';
import { ScoreValue } from '../../../components/ScoreValue';
import { useAction } from '../../../components/useAction';
import { useDialog } from '../../../components/useDialog';
import { t } from '../../../i18n/t';
import { EnterButton } from '../../../keyboard/EnterButton';
import { useKeyTarget } from '../../../keyboard/KeyboardProvider';
import { LinkedPlayerBadge } from '../PlayerLink';
import { type MatchView } from '../types';
import { type EntryHandover, useEntryHandover } from './entryHandover';
import { HandHeader } from './HandHeader';
import { type OnRecord, useLastRecord } from './lastRecord';
import { NumberEntry } from './NumberEntry';
import { OwnerHandMenu } from './OwnerHandMenu';
import { PressableRow } from './PressableRow';
import { type RecordAction, RecordDialog } from './RecordDialog';

/**
 * The card where tricks won are entered: by a player for themselves, or by the
 * owner for the next player in table order who hasn't reported.
 */
function ReportEntry({
  view,
  hand,
  handover,
  onRecord,
  player,
}: {
  hand: Hand;
  handover: EntryHandover;
  onRecord?: OnRecord;
  player: MatchPlayer;
  view: MatchView;
}): ReactNode {
  const { run } = useAction();
  const isMe = player.id === view.me?.id;
  const question = isMe ? t('scoring.pick') : t('scoring.pickOther', { name: player.name });

  return (
    <Box sx={{ p: 2, borderRadius: 4, border: 2, borderColor: 'primary.main' }}>
      <NumberEntry
        handover={handover}
        heading={
          <Typography variant={isMe ? 'h4' : 'h6'} component="p">
            {question}
          </Typography>
        }
        label={question}
        max={hand.cardsPerHand}
        nextId={nextToReport(hand, player.id)}
        onSubmit={(tricksWon) =>
          run(async () => {
            await reportTricks(view.match.id, hand.id, player.id, tricksWon);
            onRecord?.(player.id, tricksWon);
          })
        }
        playerId={player.id}
        registeredFor={(playerId) => hand.entries[playerId]?.tricksWon ?? null}
        submitLabel={t('scoring.submit')}
        suit="blue"
      />
    </Box>
  );
}

/**
 * The owner records or corrects a player's result, in any order.
 */
function ResultDialog({
  action,
  view,
  hand,
  player,
  onClose,
  onRecord,
}: {
  action: RecordAction;
  hand: Hand;
  onClose: () => void;
  onRecord: OnRecord;
  player: MatchPlayer;
  view: MatchView;
}): ReactNode {
  return (
    <RecordDialog
      action={action}
      title={t('scoring.pickFor', { name: player.name })}
      max={hand.cardsPerHand}
      initial={hand.entries[player.id]?.tricksWon ?? null}
      onClose={onClose}
      onSave={async (value) => {
        await reportTricks(view.match.id, hand.id, player.id, value);
        onRecord(player.id, value);
      }}
    />
  );
}

function ResultRow({
  view,
  hand,
  handover,
  onRecord,
  player,
  collecting,
  recordAction,
}: {
  /**
   * Whether the owner enters this player's result now, in this row.
   */
  collecting: boolean;
  hand: Hand;
  handover: EntryHandover;
  onRecord: OnRecord;
  player: MatchPlayer;
  recordAction: RecordAction;
  view: MatchView;
}): ReactNode {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const dialogs = useDialog<'record'>();
  const entry = hand.entries[player.id];
  const tricksWon = entry?.tricksWon ?? null;
  const score = entryScore(entry, view.match.settings);
  const hit = isBidHit(entry);

  return (
    <ListItem
      data-collecting={collecting || undefined}
      disableGutters
      divider
      sx={{
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 1.25,
        py: 1.25,
        px: 1,
        bgcolor: collecting
          ? 'color-mix(in srgb, var(--mui-palette-primary-main) 10%, transparent)'
          : undefined,
        transition: 'background-color 300ms ease',
      }}
    >
      <PressableRow
        label={`${t('scoring.record')}: ${player.name}`}
        onPress={view.canManage ? () => dialogs.open('record') : undefined}
        badge={
          <LinkedPlayerBadge
            player={player}
            isMe={player.id === view.me?.id}
            caption={
              tricksWon === null
                ? t('scoring.pending')
                : hit
                  ? t('scoring.hit')
                  : t('scoring.missed', {
                      diff: Math.abs((entry?.bid ?? 0) - tricksWon),
                    })
            }
          />
        }
        actions={
          view.canManage && (
            <>
              <IconButton
                size="small"
                aria-label={`${t('common.more')}: ${player.name}`}
                onClick={(event) => setAnchor(event.currentTarget)}
              >
                <MoreVert fontSize="small" />
              </IconButton>
              <Menu
                anchorEl={anchor}
                open={!!anchor}
                onClose={() => setAnchor(null)}
                {...BELOW_END_OF_ROW}
              >
                <MenuItem
                  disabled={tricksWon === null || recordAction.pending}
                  onClick={() => {
                    setAnchor(null);
                    recordAction.run(() => reportTricks(view.match.id, hand.id, player.id, null));
                  }}
                >
                  <ListItemIcon>
                    <LockOpenOutlined fontSize="small" />
                  </ListItemIcon>
                  {t('scoring.clear')}
                </MenuItem>
              </Menu>
            </>
          )
        }
      >
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexShrink: 0 }}>
          <PlayingCard
            width={32}
            value={entry?.bid ?? 0}
            suit="orange"
            label={t('bidding.bidOf', {
              name: player.name,
              bid: entry?.bid ?? 0,
            })}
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
                : t('scoring.result', {
                    name: player.name,
                    bid: entry?.bid ?? 0,
                    tricks: tricksWon,
                  })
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
      </PressableRow>
      {view.canManage && dialogs.dialog === 'record' && (
        <ResultDialog
          action={recordAction}
          view={view}
          hand={hand}
          player={player}
          onClose={dialogs.close}
          onRecord={onRecord}
        />
      )}
      {collecting && (
        <ReportEntry
          key={`${hand.id}-${player.id}`}
          view={view}
          hand={hand}
          handover={handover}
          onRecord={onRecord}
          player={player}
        />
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
  const canReport = canReportOwnTricks(view.match, hand, view.user?.id);
  // The owner collects the results one at a time, right in that player's row: in
  // table order from the lead player, unless they chose someone else.
  const [chosenId, setChosenId] = useState<null | string>(null);

  // The choice ends with that player's result, so clearing the result later
  // doesn't take the entry away from whoever has it by then.
  if (chosenId !== null && (!hand.players.includes(chosenId) || hasReported(hand, chosenId))) {
    setChosenId(null);
  }

  const collectingId = view.canManage ? (chosenId ?? nextToReport(hand)) : null;
  const registeredFor = (playerId: string): null | number =>
    hand.entries[playerId]?.tricksWon ?? null;
  const handover = useEntryHandover(view, collectingId, registeredFor);
  const recordAction = useAction();
  const cardRef = useRef<HTMLDivElement>(null);

  // What had the focus when a page key was pressed.
  const focusedRef = useRef<Element | null>(null);

  // Only chooses whose result comes next: nothing is saved, and a number being
  // entered for the player left behind is dropped.
  useKeyTarget(cardRef, 'page', (event) => {
    const direction = event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : null;

    // A correction closed while it was being saved holds the entry where it is.
    if (direction && collectingId && recordAction.pending) {
      return true;
    }

    const next = direction && collectingId ? stepToReport(hand, collectingId, direction) : null;

    if (next === null) {
      return false;
    }

    focusedRef.current = event.target instanceof Element ? event.target : null;
    setChosenId(next);

    return true;
  });

  // Shows the row the entry jumped to, both when it is chosen and when the entry
  // goes back to the table order.
  const lastChosenIdRef = useRef(chosenId);

  useEffect(() => {
    if (lastChosenIdRef.current !== chosenId) {
      lastChosenIdRef.current = chosenId;

      const row = cardRef.current?.querySelector('[data-collecting]');

      row?.scrollIntoView({ block: 'nearest' });

      // The focus follows only when it was on the entry the page key replaced, to
      // the option Tab would reach.
      if (focusedRef.current?.isConnected === false) {
        row
          ?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
          ?.focus({ preventScroll: true });
      }

      focusedRef.current = null;
    }
  }, [chosenId]);

  const lastRecord = useLastRecord({
    canCorrect: view.canManage,
    element: cardRef,
    registeredFor,
  });
  const correcting = lastRecord.correctingId ? view.playerById(lastRecord.correctingId) : undefined;

  return (
    <Card ref={cardRef}>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <HandHeader hand={hand} title={t('scoring.title')} />
          {canReport && !view.canManage && view.me && (
            <ReportEntry view={view} hand={hand} handover={handover} player={view.me} />
          )}
          <List disablePadding aria-label={t('scoring.title')}>
            {players.map((player) => (
              <ResultRow
                key={player.id}
                view={view}
                hand={hand}
                handover={handover}
                onRecord={lastRecord.onRecord}
                player={player}
                recordAction={recordAction}
                collecting={player.id === collectingId}
              />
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
              {t('scoring.problem.sumMismatch', {
                sum,
                tricks: hand.cardsPerHand,
              })}
            </Alert>
          )}
          {view.canManage && (
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <OwnerHandMenu view={view} hand={hand} />
              <EnterButton
                variant="contained"
                size="large"
                disabled={!!problem}
                loading={pending}
                onClick={() =>
                  run(() => closeHand(view.match.id, hand.id), {
                    error: t('scoring.closeError'),
                  })
                }
                sx={{ flex: { xs: 1, sm: 'none' } }}
              >
                {t('scoring.close')}
              </EnterButton>
            </Stack>
          )}
        </Stack>
      </CardContent>
      {correcting && (
        <ResultDialog
          action={recordAction}
          view={view}
          hand={hand}
          player={correcting}
          onClose={lastRecord.stop}
          onRecord={lastRecord.onRecord}
        />
      )}
    </Card>
  );
}
