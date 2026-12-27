import MoreVert from '@mui/icons-material/MoreVert';
import RecordVoiceOverOutlined from '@mui/icons-material/RecordVoiceOverOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { keyframes } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { type ReactNode, useRef, useState } from 'react';

import { givePlayerTurn, placeBid, startPlaying } from '~/data/matches';
import {
  allowedBids,
  biddingOrder,
  bidsProblem,
  bidSum,
  hasBid,
  nextPlayerTurn,
} from '~/domain/bidding';
import { canPlaceOwnBid, isAtTable } from '~/domain/permissions';
import { BidSumRule, type Hand, type MatchPlayer } from '~/domain/types';

import { PlayingCard } from '../../../cards/PlayingCard';
import { LiveAnnouncer } from '../../../components/LiveAnnouncer';
import { BELOW_END_OF_ROW } from '../../../components/menuPosition';
import { useAction } from '../../../components/useAction';
import { useDialog } from '../../../components/useDialog';
import { t } from '../../../i18n/t';
import { EnterButton } from '../../../keyboard/EnterButton';
import { LinkedPlayerBadge } from '../PlayerLink';
import { type MatchView } from '../types';
import { type EntryHandover, useEntryHandover } from './entryHandover';
import { HandHeader } from './HandHeader';
import { type OnRecord, useLastRecord } from './lastRecord';
import { NumberEntry } from './NumberEntry';
import { OwnerHandMenu } from './OwnerHandMenu';
import { PressableRow } from './PressableRow';
import { type RecordAction, RecordDialog } from './RecordDialog';

const glow = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--mui-palette-secondary-main) 45%, transparent); }
  50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--mui-palette-secondary-main) 0%, transparent); }
`;

function ruleHint(
  view: MatchView,
  hand: Hand,
  player: MatchPlayer,
  isMe: boolean,
  allowed: number[],
): null | string {
  const rule = view.match.settings.bidSumRule;

  if (allowed.length === 0) {
    return t('bidding.noneAllowed');
  }

  if (rule === BidSumRule.MUST_EQUAL && allowed.length === 1) {
    const bid = allowed[0] ?? 0;

    return isMe
      ? t('bidding.forced', { bid })
      : t('bidding.forcedOther', { name: player.name, bid });
  }

  if (rule === BidSumRule.MUST_NOT_EQUAL && allowed.length === hand.cardsPerHand) {
    const bid = hand.cardsPerHand - bidSum(hand, player.id);

    return isMe
      ? t('bidding.forbidden', { bid })
      : t('bidding.forbiddenOther', { name: player.name, bid });
  }

  return null;
}

/**
 * The card where a bid is entered: by a player for themselves, or by the owner
 * for the player on turn.
 */
function BidEntry({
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
  const allowed = allowedBids(hand, view.match.settings, player.id);
  const hint = ruleHint(view, hand, player, isMe, allowed);
  const question = isMe ? t('bidding.pick') : t('bidding.pickOther', { name: player.name });

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 4,
        border: 2,
        borderColor: 'secondary.main',
        bgcolor: 'color-mix(in srgb, var(--mui-palette-secondary-main) 7%, transparent)',
        animation: `${glow} 2.4s ease-in-out infinite`,
      }}
    >
      <NumberEntry
        allowed={allowed}
        color="secondary"
        handover={handover}
        heading={
          isMe ? (
            <>
              <Typography variant="h4" component="p">
                {t('bidding.yourTurn')}
              </Typography>
              <Typography sx={{ color: 'text.secondary' }}>{question}</Typography>
            </>
          ) : (
            <Typography variant="h6" component="p">
              {question}
            </Typography>
          )
        }
        hint={
          hint && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {hint}
            </Typography>
          )
        }
        initial={allowed.length === 1 ? allowed[0] : null}
        label={question}
        max={hand.cardsPerHand}
        nextId={nextPlayerTurn(hand, player.id)}
        onSubmit={(bid) =>
          run(async () => {
            await placeBid(view.match.id, hand.id, player.id, bid);
            onRecord?.(player.id, bid);
          })
        }
        playerId={player.id}
        registeredFor={(playerId) => hand.entries[playerId]?.bid ?? null}
        submitLabel={t('bidding.submit')}
        suit="orange"
      />
    </Box>
  );
}

/**
 * The owner records or corrects a player's bid, whoever is on turn.
 */
function BidDialog({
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
      title={t('bidding.pickFor', { name: player.name })}
      max={hand.cardsPerHand}
      initial={hand.entries[player.id]?.bid ?? null}
      allowed={allowedBids(hand, view.match.settings, player.id)}
      onClose={onClose}
      onSave={async (value) => {
        await placeBid(view.match.id, hand.id, player.id, value);
        onRecord(player.id, value);
      }}
    />
  );
}

function BidRow({
  view,
  hand,
  handover,
  onRecord,
  player,
  recordAction,
}: {
  hand: Hand;
  handover: EntryHandover;
  onRecord: OnRecord;
  player: MatchPlayer;
  recordAction: RecordAction;
  view: MatchView;
}): ReactNode {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const dialogs = useDialog<'record'>();
  const bid = hand.entries[player.id]?.bid ?? null;
  const onTurn = hand.playerTurn === player.id;
  const highlighted = onTurn && isAtTable(view.match, view.user?.id);
  // The owner collects the bids one at a time, right in the row of the player
  // on turn, whoever they are.
  const collecting = view.canManage && onTurn && bid === null;

  return (
    <ListItem
      disableGutters
      divider
      sx={{
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 1.25,
        py: 1.25,
        px: 1,
        bgcolor: highlighted
          ? 'color-mix(in srgb, var(--mui-palette-secondary-main) 10%, transparent)'
          : undefined,
        transition: 'background-color 300ms ease',
      }}
    >
      <PressableRow
        label={`${t('bidding.record')}: ${player.name}`}
        onPress={view.canManage ? () => dialogs.open('record') : undefined}
        badge={<LinkedPlayerBadge player={player} isMe={player.id === view.me?.id} />}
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
                  disabled={onTurn || recordAction.pending}
                  onClick={() => {
                    setAnchor(null);
                    recordAction.run(() => givePlayerTurn(view.match.id, hand.id, player.id));
                  }}
                >
                  <ListItemIcon>
                    <RecordVoiceOverOutlined fontSize="small" />
                  </ListItemIcon>
                  {t('bidding.giveTurn')}
                </MenuItem>
              </Menu>
            </>
          )
        }
      >
        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
          {hand.leadPlayer === player.id && (
            <Chip size="small" variant="outlined" label={t('bidding.leadBadge')} />
          )}
          {highlighted && <Chip size="small" color="secondary" label={t('bidding.turnBadge')} />}
        </Stack>
        <PlayingCard
          key={hand.id}
          width={40}
          value={bid ?? ''}
          suit="orange"
          faceDown={bid === null}
          label={
            bid === null
              ? t('bidding.hidden', { name: player.name })
              : t('bidding.bidOf', { name: player.name, bid })
          }
        />
      </PressableRow>
      {view.canManage && dialogs.dialog === 'record' && (
        <BidDialog
          action={recordAction}
          view={view}
          hand={hand}
          player={player}
          onClose={dialogs.close}
          onRecord={onRecord}
        />
      )}
      {collecting && (
        <BidEntry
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
 * Whether anyone has placed a bid in the hand.
 */
function hasAnyBid(hand: Hand): boolean {
  return hand.players.some((playerId) => hasBid(hand, playerId));
}

/**
 * The sum of the bids, on the card at the top of the panel. It turns over with
 * the first bid, so an empty table never reads as a total of zero.
 */
function BidSumCard({ hand }: { hand: Hand }): ReactNode {
  const started = hasAnyBid(hand);
  const sum = bidSum(hand);

  return (
    <Stack spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
      <PlayingCard
        width={48}
        value={started ? sum : ''}
        suit="green"
        faceDown={!started}
        label={
          started ? t('bidding.sum', { sum, tricks: hand.cardsPerHand }) : t('bidding.sumHidden')
        }
      />
      <Typography variant="caption" aria-hidden sx={{ color: 'text.secondary', lineHeight: 1.2 }}>
        {t('bidding.sumCaption')}
      </Typography>
    </Stack>
  );
}

/**
 * Bidding: players bid one at a time, from the lead player, clockwise.
 */
export function BiddingPanel({ view, hand }: { hand: Hand; view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const order = biddingOrder(hand)
    .map((playerId) => view.playerById(playerId))
    .filter((player): player is MatchPlayer => !!player);
  const turnPlayer = hand.playerTurn ? view.playerById(hand.playerTurn) : undefined;
  // Who only follows the match sees the bids, but not whose turn it is.
  const showsTurn = isAtTable(view.match, view.user?.id);
  const problem = bidsProblem(hand, view.match.settings);
  const sum = bidSum(hand);
  const registeredFor = (playerId: string): null | number => hand.entries[playerId]?.bid ?? null;
  const handover = useEntryHandover(view, view.canManage ? hand.playerTurn : null, registeredFor);
  const myTurn = canPlaceOwnBid(view.match, hand, view.user?.id);
  const recordAction = useAction();
  const cardRef = useRef<HTMLDivElement>(null);
  const lastRecord = useLastRecord({
    canCorrect: view.canManage,
    element: cardRef,
    registeredFor,
  });
  const correcting = lastRecord.correctingId ? view.playerById(lastRecord.correctingId) : undefined;

  let status: null | string = t('bidding.allPlaced');
  let turnAnnouncement: null | string = t('bidding.allPlaced');

  if (turnPlayer && showsTurn) {
    status =
      turnPlayer.id === view.me?.id
        ? t('bidding.yourTurn')
        : t('bidding.turnOf', { name: turnPlayer.name });
    turnAnnouncement = t('bidding.announce', { name: turnPlayer.name });
  } else if (turnPlayer) {
    status = null;
    turnAnnouncement = null;
  }

  // The sum goes with the turn, so a screen reader also hears a correction, which
  // changes the sum and not the turn.
  const announcement = [
    ...(turnAnnouncement ? [turnAnnouncement] : []),
    ...(hasAnyBid(hand) ? [t('bidding.sum', { sum, tricks: hand.cardsPerHand })] : []),
  ].join(' ');

  return (
    <Card ref={cardRef}>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <HandHeader
            view={view}
            hand={hand}
            title={t('bidding.title')}
            aside={<BidSumCard hand={hand} />}
          />
          <LiveAnnouncer message={announcement} />
          {status && (
            <Typography
              variant="h5"
              component="p"
              sx={{ color: turnPlayer ? 'secondary.main' : 'success.main' }}
            >
              {status}
            </Typography>
          )}

          {/* The owner enters every bid in the list below, the player on turn's row. */}
          {myTurn && !view.canManage && view.me && (
            <BidEntry view={view} hand={hand} handover={handover} player={view.me} />
          )}

          <List disablePadding aria-label={t('bidding.title')}>
            {order.map((player) => (
              <BidRow
                key={player.id}
                view={view}
                hand={hand}
                handover={handover}
                onRecord={lastRecord.onRecord}
                player={player}
                recordAction={recordAction}
              />
            ))}
          </List>

          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
              textAlign: 'center',
            }}
          >
            {t('bidding.sum', { sum, tricks: hand.cardsPerHand })}
          </Typography>

          {view.canManage && (
            <Stack spacing={1} sx={{ alignItems: { xs: 'stretch', sm: 'flex-end' } }}>
              {problem && problem !== 'missingBids' && (
                <Alert severity="warning">
                  {t(`bidding.problem.${problem}`, {
                    tricks: hand.cardsPerHand,
                  })}
                </Alert>
              )}
              <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                <OwnerHandMenu view={view} hand={hand} />
                <EnterButton
                  variant="contained"
                  size="large"
                  disabled={!!problem}
                  loading={pending}
                  onClick={() => run(() => startPlaying(view.match.id, hand.id))}
                  sx={{ flex: { xs: 1, sm: 'none' } }}
                >
                  {t('bidding.start')}
                </EnterButton>
              </Stack>
            </Stack>
          )}
        </Stack>
      </CardContent>
      {correcting && (
        <BidDialog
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
