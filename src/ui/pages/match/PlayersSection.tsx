import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import FaceOutlined from '@mui/icons-material/FaceOutlined';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import PersonRemoveAlt1Outlined from '@mui/icons-material/PersonRemoveAlt1Outlined';
import ScoreboardOutlined from '@mui/icons-material/ScoreboardOutlined';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type FormEvent, type ReactNode, type Ref, useLayoutEffect, useRef, useState } from 'react';

import {
  addGuest,
  HandInProgressError,
  moveSeat,
  PlayersNotJoiningError,
  rejoinPlayer,
  removePlayer,
  renamePlayer,
  SeatMoveInProgressError,
  setStartingScore,
} from '~/data/matches';
import {
  activePlayers,
  canBringBackPlayers,
  canChooseAvatar,
  canEditStartingScore,
  canRemovePlayers,
  hasRoomForPlayer,
  isLateJoin,
} from '~/domain/players';
import { MAX_NAME_LENGTH, MAX_PLAYERS } from '~/domain/settings';
import { type MatchPlayer } from '~/domain/types';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { BELOW_END_OF_ROW } from '../../components/menuPosition';
import { useAction } from '../../components/useAction';
import { useDialog } from '../../components/useDialog';
import { formatScore } from '../../i18n/format';
import { t } from '../../i18n/t';
import { ignoreHeldEnter } from '../../keyboard/ignoreHeldEnter';
import { useLetterKeys } from '../../keyboard/useLetterKeys';
import { GuestAvatarDialog } from './GuestAvatarDialog';
import { LinkedPlayerBadge } from './PlayerLink';
import { type PlayerReorder, SortablePlayers } from './SortablePlayers';
import { useTableOrder } from './TableOrder';
import { type MatchView } from './types';

/**
 * Whether a typed starting score is a whole number, negative ones included.
 */
function isWholeNumber(value: string): boolean {
  return value.trim() !== '' && Number.isInteger(Number(value));
}

function AddGuestForm({
  inputRef,
  view,
}: {
  inputRef: Ref<HTMLInputElement>;
  view: MatchView;
}): ReactNode {
  const { pending, run } = useAction();
  const [name, setName] = useState('');
  // The same rule the save applies: a late join once a hand was closed.
  const late = isLateJoin(view.match.handsPlayed);
  const full = !hasRoomForPlayer(view.match);

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();

    if (!name.trim()) {
      return;
    }

    const guestName = name;

    // Clear right away, so the next name can be typed while this one is saved.
    setName('');

    const saved = await run(() => addGuest(view.match, guestName), {
      error: t('players.addGuest.error', { name: guestName.trim() }),
    });

    // Bring the name back for a retry, unless another one was typed meanwhile;
    // the error message names it in that case.
    if (!saved) {
      setName((current) => (current === '' ? guestName : current));
    }
  };

  if (full) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {t('players.full', { max: MAX_PLAYERS })}
      </Typography>
    );
  }

  return (
    <Box component="form" onSubmit={(event: FormEvent) => submit(event)}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 2, sm: 1 }}
        sx={{ alignItems: { xs: 'stretch', sm: 'flex-start' } }}
      >
        <TextField
          size="small"
          inputRef={inputRef}
          label={t('players.addGuest.label')}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            // Back to the shortcuts, which a text field keeps off.
            if (event.key === 'Escape' && event.target instanceof HTMLElement) {
              event.target.blur();
            }
          }}
          helperText={late ? t('players.addGuest.lateHint') : t('players.addGuest.hint')}
          slotProps={{
            htmlInput: { maxLength: MAX_NAME_LENGTH },
            // On a phone the hint lines up with the edges of the field.
            formHelperText: { sx: { mx: { xs: 0, sm: 1.75 } } },
          }}
        />
        <Button
          type="submit"
          variant="outlined"
          loading={pending}
          disabled={!name.trim()}
          startIcon={<PersonAddAlt1Outlined />}
          sx={{ flexShrink: 0 }}
        >
          {t('players.addGuest.submit')}
        </Button>
      </Stack>
    </Box>
  );
}

function PlayerActions({
  view,
  player,
  reorder,
}: {
  player: MatchPlayer;
  reorder?: PlayerReorder;
  view: MatchView;
}): ReactNode {
  const { pending, run } = useAction();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const dialogs = useDialog<'avatar' | 'remove' | 'rename' | 'startingScore'>();
  const [name, setName] = useState(player.name);
  const [score, setScore] = useState(String(player.startingScore));
  const scoreValid = isWholeNumber(score);
  // The record the owner saw on opening a dialog, which the save is bound to.
  const [target, setTarget] = useState(player);
  // Once a hand was closed, a removed player's record stays (removePlayer).
  const keepsRecord = view.match.handsPlayed > 0;

  const rename = (event: FormEvent): void => {
    event.preventDefault();

    const closeThis = dialogs.closer();

    run(() => renamePlayer(view.match.id, target, name)).then((ok) => ok && closeThis());
  };

  const saveScore = (event: FormEvent): void => {
    event.preventDefault();

    const closeThis = dialogs.closer();

    run(() => setStartingScore(view.match.id, target, Number(score))).then(
      (ok) => ok && closeThis(),
    );
  };

  return (
    <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
      <IconButton
        size="small"
        aria-label={`${t('common.more')}: ${player.name}`}
        onClick={(event) => setAnchor(event.currentTarget)}
        onKeyDown={ignoreHeldEnter}
      >
        <MoreHoriz fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} {...BELOW_END_OF_ROW}>
        {player.active && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              setTarget(player);
              setName(player.name);
              dialogs.open('rename');
            }}
          >
            <ListItemIcon>
              <EditOutlined fontSize="small" />
            </ListItemIcon>
            {t('players.rename')}
          </MenuItem>
        )}
        {player.active && canChooseAvatar(player) && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              setTarget(player);
              dialogs.open('avatar');
            }}
          >
            <ListItemIcon>
              <FaceOutlined fontSize="small" />
            </ListItemIcon>
            {t('players.avatar')}
          </MenuItem>
        )}
        {player.active && canEditStartingScore(player) && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              setTarget(player);
              setScore(String(player.startingScore));
              dialogs.open('startingScore');
            }}
          >
            <ListItemIcon>
              <ScoreboardOutlined fontSize="small" />
            </ListItemIcon>
            {t('players.startingScore')}
          </MenuItem>
        )}
        {reorder && <Divider />}
        {reorder && (
          <MenuItem
            disabled={!reorder.canMoveUp}
            onClick={() => {
              setAnchor(null);
              reorder.moveUp();
            }}
          >
            <ListItemIcon>
              <ArrowUpward fontSize="small" />
            </ListItemIcon>
            {t('players.moveUp')}
          </MenuItem>
        )}
        {reorder && (
          <MenuItem
            disabled={!reorder.canMoveDown}
            onClick={() => {
              setAnchor(null);
              reorder.moveDown();
            }}
          >
            <ListItemIcon>
              <ArrowDownward fontSize="small" />
            </ListItemIcon>
            {t('players.moveDown')}
          </MenuItem>
        )}
        {player.active && <Divider />}
        {player.active ? (
          <MenuItem
            sx={{ color: 'error.main' }}
            disabled={!canRemovePlayers(view.match)}
            onClick={() => {
              setAnchor(null);
              setTarget(player);
              dialogs.open('remove');
            }}
          >
            <ListItemIcon sx={{ color: 'inherit' }}>
              <PersonRemoveAlt1Outlined fontSize="small" />
            </ListItemIcon>
            <ListItemText
              sx={{ whiteSpace: 'normal' }}
              primary={t('players.remove')}
              secondary={
                canRemovePlayers(view.match) ? undefined : t('players.remove.betweenHands')
              }
            />
          </MenuItem>
        ) : (
          <MenuItem
            disabled={!canBringBackPlayers(view.match) || !hasRoomForPlayer(view.match)}
            onClick={() => {
              setAnchor(null);
              run(() => rejoinPlayer(view.match.id, player.id), {
                error: (error) =>
                  error instanceof PlayersNotJoiningError
                    ? t('players.rejoin.whileJoining')
                    : t('players.full', { max: MAX_PLAYERS }),
              });
            }}
          >
            <ListItemIcon>
              <PersonAddAlt1Outlined fontSize="small" />
            </ListItemIcon>
            <ListItemText
              sx={{ whiteSpace: 'normal' }}
              primary={t('players.rejoin')}
              secondary={
                canBringBackPlayers(view.match) ? undefined : t('players.rejoin.whileJoining')
              }
            />
          </MenuItem>
        )}
      </Menu>

      <Dialog open={dialogs.dialog === 'rename'} onClose={dialogs.close} fullWidth maxWidth="xs">
        {/* A form, so Enter saves too. It has no box: the dialog lays out its parts. */}
        <Box
          component="form"
          onKeyDown={ignoreHeldEnter}
          onSubmit={rename}
          sx={{ display: 'contents' }}
        >
          <DialogTitle>{t('players.rename.title')}</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              label={t('players.addGuest.label')}
              value={name}
              onChange={(event) => setName(event.target.value)}
              slotProps={{ htmlInput: { maxLength: MAX_NAME_LENGTH } }}
              sx={{ mt: 1 }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={dialogs.close}>{t('common.cancel')}</Button>
            <Button type="submit" variant="contained" disabled={!name.trim()} loading={pending}>
              {t('common.save')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <GuestAvatarDialog
        open={dialogs.dialog === 'avatar'}
        matchId={view.match.id}
        player={target}
        onClose={dialogs.close}
        closer={dialogs.closer}
      />

      <Dialog
        open={dialogs.dialog === 'startingScore'}
        onClose={dialogs.close}
        fullWidth
        maxWidth="xs"
      >
        <Box
          component="form"
          noValidate
          onKeyDown={ignoreHeldEnter}
          onSubmit={saveScore}
          sx={{ display: 'contents' }}
        >
          <DialogTitle>{t('players.startingScore.title', { name: player.name })}</DialogTitle>
          <DialogContent>
            <DialogContentText>{t('players.startingScore.body')}</DialogContentText>
            <TextField
              autoFocus
              type="number"
              label={t('players.startingScore.label')}
              value={score}
              onChange={(event) => setScore(event.target.value)}
              error={!scoreValid}
              helperText={scoreValid ? undefined : t('players.startingScore.invalid')}
              slotProps={{ htmlInput: { inputMode: 'numeric', step: 1 } }}
              sx={{ mt: 2 }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={dialogs.close}>{t('common.cancel')}</Button>
            <Button type="submit" variant="contained" disabled={!scoreValid} loading={pending}>
              {t('common.save')}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <ConfirmDialog
        open={dialogs.dialog === 'remove'}
        title={t('players.remove.title', { name: player.name })}
        body={
          keepsRecord
            ? t('players.remove.bodyPlayed', { name: player.name })
            : t('players.remove.bodyNew', { name: player.name })
        }
        confirmLabel={t('players.remove')}
        destructive
        pending={pending}
        onClose={dialogs.close}
        onConfirm={() => {
          const closeThis = dialogs.closer();

          run(() => removePlayer(view.match, target), {
            error: (error) =>
              error instanceof HandInProgressError
                ? t('players.remove.betweenHands')
                : t('match.actionError'),
          }).then((ok) => ok && closeThis());
        }}
      />
    </Stack>
  );
}

/**
 * How a player plays and, for a late joiner, the score they started with.
 */
function playerCaption(player: MatchPlayer): string {
  const kind = player.kind === 'user' ? t('players.kind.user') : t('players.kind.guest');

  return player.lateJoiner
    ? `${kind} · ${t('players.lateJoiner', { score: formatScore(player.startingScore) })}`
    : kind;
}

function PlayersList({ view }: { view: MatchView }): ReactNode {
  const { run } = useAction();
  const { reorder } = useTableOrder();
  const active = activePlayers(view.match.players);
  const left = view.match.players.filter((player) => !player.active);

  if (view.match.players.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary', py: 2 }}>
        {t('players.empty')}
      </Typography>
    );
  }

  const move = (
    playerId: string,
    to: number,
    seen: readonly MatchPlayer[],
    onHop?: (order: readonly MatchPlayer[]) => void,
  ): Promise<boolean> =>
    run(() => reorder(() => moveSeat(view.match.id, seen, playerId, to, onHop)), {
      error: (error) =>
        error instanceof SeatMoveInProgressError
          ? t('players.tableMoving')
          : t('match.actionError'),
    });

  return (
    <List disablePadding aria-label={t('players.title')}>
      <SortablePlayers
        canReorder={view.canManage}
        meId={view.me?.id}
        players={active}
        renderActions={
          view.canManage
            ? (player, order): ReactNode => (
                <PlayerActions view={view} player={player} reorder={order} />
              )
            : undefined
        }
        renderCaption={playerCaption}
        onMove={move}
      />
      {left.map((player) => (
        <ListItem
          key={player.id}
          disableGutters
          divider
          secondaryAction={
            view.canManage ? <PlayerActions view={view} player={player} /> : undefined
          }
          sx={{ pr: view.canManage ? 7 : 0, py: 1 }}
        >
          <LinkedPlayerBadge
            player={player}
            isMe={player.id === view.me?.id}
            caption={playerCaption(player)}
          />
        </ListItem>
      ))}
    </List>
  );
}

/**
 * The players at the table. Everyone sees the list; the owner also reorders,
 * renames, removes and adds players. While a hand is on, it is folded.
 */
export function PlayersSection({
  view,
  collapsible = false,
}: {
  collapsible?: boolean;
  view: MatchView;
}): ReactNode {
  const count = activePlayers(view.match.players).length;
  const sectionRef = useRef<HTMLDivElement>(null);
  const guestNameRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const focusOnUnfoldRef = useRef(false);

  // The field can take the focus as soon as the section starts to unfold, so
  // the name can be typed right away. The page scrolls to it once unfolded.
  useLayoutEffect(() => {
    if (expanded && focusOnUnfoldRef.current) {
      focusOnUnfoldRef.current = false;
      guestNameRef.current?.focus({ preventScroll: true });
    }
  }, [expanded]);

  const addPlayer = (): void => {
    if (collapsible && !expanded) {
      focusOnUnfoldRef.current = true;
      setExpanded(true);
    } else {
      guestNameRef.current?.focus();
    }
  };

  useLetterKeys(sectionRef, {
    J: view.canManage && hasRoomForPlayer(view.match) ? addPlayer : undefined,
  });

  const content = (
    <Stack spacing={2}>
      {view.canManage && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('players.tableOrderHint')}
        </Typography>
      )}
      <PlayersList view={view} />
      {view.canManage && <AddGuestForm view={view} inputRef={guestNameRef} />}
    </Stack>
  );

  if (collapsible) {
    return (
      // The card draws the border and the corners. An accordion styles its own
      // corners by its position among siblings, which leaves them uneven.
      <Card ref={sectionRef}>
        <Accordion
          disableGutters
          square
          expanded={expanded}
          onChange={(_, open) => setExpanded(open)}
          slotProps={{
            transition: {
              onEntered: () => {
                if (document.activeElement === guestNameRef.current) {
                  guestNameRef.current?.scrollIntoView({ block: 'center' });
                }
              },
            },
          }}
          sx={{ '&::before': { display: 'none' } }}
        >
          <AccordionSummary expandIcon={<ExpandMore />} sx={{ py: 0.5 }}>
            <Typography variant="h5" component="h2">
              {t('players.manage')}{' '}
              <Typography component="span" sx={{ color: 'text.secondary' }}>
                ({t('players.count', { count, max: MAX_PLAYERS })})
              </Typography>
            </Typography>
          </AccordionSummary>
          <AccordionDetails>{content}</AccordionDetails>
        </Accordion>
      </Card>
    );
  }

  return (
    <Card ref={sectionRef}>
      <CardContent>
        <Stack
          direction="row"
          sx={{
            justifyContent: 'space-between',
            alignItems: 'baseline',
            mb: 1,
          }}
        >
          <Typography variant="h4" component="h2">
            {t('players.title')}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('players.count', { count, max: MAX_PLAYERS })}
          </Typography>
        </Stack>
        {content}
      </CardContent>
    </Card>
  );
}
