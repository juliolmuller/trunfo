import FlagOutlined from '@mui/icons-material/FlagOutlined';
import GroupOutlined from '@mui/icons-material/GroupOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import SyncAltOutlined from '@mui/icons-material/SyncAltOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { useTheme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useRef, useState } from 'react';

import {
  InvalidRecordError,
  type SeenState,
  setStatus,
  SettingsLockedError,
  StaleHandError,
  updateMatchDetails,
} from '~/data/matches';
import { areSettingsLocked, MAX_NAME_LENGTH } from '~/domain/settings';
import { MATCH_STATUSES, MatchStatus } from '~/domain/types';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { draftFromSettings, settingsFromDraft } from '../../components/settingsDraft';
import { SettingsFields } from '../../components/SettingsFields';
import { useAction } from '../../components/useAction';
import { useDialog } from '../../components/useDialog';
import { t } from '../../i18n/t';
import { MenuKey } from '../../keyboard/KeyCap';
import { useLetterKeys } from '../../keyboard/useLetterKeys';
import { TransferDialog } from './TransferDialog';
import { type MatchView, type OwnerDialogProps } from './types';

type DialogKey = 'close' | 'settings' | 'status' | 'transfer';

/**
 * The message for a failed status change: the match moved on, the change isn't
 * valid now, or anything else, such as the connection.
 */
function statusError(error: unknown): string {
  if (error instanceof StaleHandError) {
    return t('owner.statusStale');
  }

  if (error instanceof InvalidRecordError) {
    return t('owner.statusInvalid');
  }

  return t('match.actionError');
}

function seenState(view: MatchView): SeenState {
  const { status, currentHandId, handsPlayed } = view.match;

  return { status, currentHandId, handsPlayed };
}

function StatusDialog({ view, onClose, closer }: OwnerDialogProps): ReactNode {
  const { pending, run } = useAction();
  const [status, setValue] = useState<MatchStatus>(view.match.status);
  // The state the owner saw on opening, which the change is bound to.
  const [seen] = useState(() => seenState(view));

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('owner.changeStatus.title')}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{t('owner.changeStatus.hint')}</DialogContentText>
        <TextField
          select
          label={t('owner.changeStatus')}
          value={status}
          onChange={(event) => setValue(event.target.value as MatchStatus)}
        >
          {MATCH_STATUSES.map((value) => (
            <MenuItem key={value} value={value}>
              {t(`status.${value}`)}
            </MenuItem>
          ))}
        </TextField>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={pending}
          onClick={() => {
            const closeThis = closer();

            run(() => setStatus(view.match.id, status, seen), {
              error: statusError,
            }).then((ok) => ok && closeThis());
          }}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function SettingsDialog({ view, onClose, closer }: OwnerDialogProps): ReactNode {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, run } = useAction();
  const [name, setName] = useState(view.match.name);
  const [draft, setDraft] = useState(() => draftFromSettings(view.match.settings));
  const locked = areSettingsLocked(view.match);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{t('settings.title')}</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ pt: 1 }}>
          <TextField
            label={t('newMatch.name')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={!name.trim()}
            slotProps={{ htmlInput: { maxLength: MAX_NAME_LENGTH } }}
          />
          {locked ? (
            <Alert severity="info" variant="outlined">
              {t('settings.lockedAfterStart')}
            </Alert>
          ) : (
            <SettingsFields value={draft} onChange={setDraft} />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={pending}
          disabled={!name.trim()}
          onClick={() => {
            const closeThis = closer();
            const details = locked
              ? { name: name.trim() }
              : { name: name.trim(), settings: settingsFromDraft(draft) };

            run(() => updateMatchDetails(view.match.id, details), {
              error: (error) =>
                error instanceof SettingsLockedError
                  ? t('settings.lockedError')
                  : t('match.actionError'),
            }).then((ok) => ok && closeThis());
          }}
        >
          {t('settings.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * The owner's less frequent actions: settings, the players between hands,
 * status by hand, ownership and closing. `onManagePlayers` runs once the match
 * is receiving players again.
 */
export function OwnerMenu({
  view,
  onManagePlayers,
}: {
  onManagePlayers: () => void;
  view: MatchView;
}): ReactNode {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogs = useDialog<DialogKey>();
  const { dialog } = dialogs;
  const { pending, run } = useAction();
  const reopening = useAction();
  const betweenHands = view.match.status === MatchStatus.AWAITING;
  const closed = view.match.status === MatchStatus.CLOSED;
  // The state the owner saw on asking to close, which closing is bound to.
  const [closingSeen, setClosingSeen] = useState(() => seenState(view));

  const open = (key: DialogKey): void => {
    setAnchor(null);

    if (key === 'close') {
      setClosingSeen(seenState(view));
    }

    dialogs.open(key);
  };

  // The players are managed on the page the match started from, so the match
  // goes back to it until the owner resumes.
  const managePlayers = (): void => {
    setAnchor(null);
    reopening
      .run(() => setStatus(view.match.id, MatchStatus.PLAYERS_JOINING, seenState(view)), {
        error: (error) =>
          error instanceof StaleHandError ? t('players.manage.stale') : t('match.actionError'),
      })
      .then((ok) => ok && onManagePlayers());
  };

  const onLetter = useLetterKeys(
    buttonRef,
    closed
      ? {}
      : {
          C: () => open('settings'),
          E: () => open('close'),
          J: betweenHands && !reopening.pending ? managePlayers : undefined,
          S: () => open('status'),
        },
  );

  return (
    <>
      <IconButton
        ref={buttonRef}
        aria-label={t('owner.menu')}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ border: 1, borderColor: 'divider' }}
      >
        <MoreVert />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        onKeyDownCapture={onLetter}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {!closed && (
          <MenuItem onClick={() => open('settings')}>
            <ListItemIcon>
              <TuneOutlined fontSize="small" />
            </ListItemIcon>
            {t('owner.editSettings')}
            <MenuKey>C</MenuKey>
          </MenuItem>
        )}
        {betweenHands && (
          <MenuItem disabled={reopening.pending} onClick={managePlayers}>
            <ListItemIcon>
              <GroupOutlined fontSize="small" />
            </ListItemIcon>
            {t('players.manage')}
            <MenuKey>J</MenuKey>
          </MenuItem>
        )}
        {!closed && (
          <MenuItem onClick={() => open('status')}>
            <ListItemIcon>
              <SyncAltOutlined fontSize="small" />
            </ListItemIcon>
            {t('owner.changeStatus')}
            <MenuKey>S</MenuKey>
          </MenuItem>
        )}
        <MenuItem onClick={() => open('transfer')}>
          <ListItemIcon>
            <SwapHorizOutlined fontSize="small" />
          </ListItemIcon>
          {t('owner.transfer')}
        </MenuItem>
        {!closed && (
          <MenuItem onClick={() => open('close')} sx={{ color: 'error.main' }}>
            <ListItemIcon sx={{ color: 'inherit' }}>
              <FlagOutlined fontSize="small" />
            </ListItemIcon>
            {t('owner.close')}
            <MenuKey>E</MenuKey>
          </MenuItem>
        )}
      </Menu>

      {dialog === 'status' && (
        <StatusDialog view={view} onClose={dialogs.close} closer={dialogs.closer} />
      )}
      {dialog === 'settings' && (
        <SettingsDialog view={view} onClose={dialogs.close} closer={dialogs.closer} />
      )}
      {dialog === 'transfer' && (
        <TransferDialog view={view} onClose={dialogs.close} closer={dialogs.closer} />
      )}
      <ConfirmDialog
        open={dialog === 'close'}
        title={t('owner.close.title')}
        body={t('owner.close.body')}
        confirmLabel={t('owner.close.submit')}
        destructive
        pending={pending}
        onClose={dialogs.close}
        onConfirm={() => {
          const closeThis = dialogs.closer();

          run(() => setStatus(view.match.id, MatchStatus.CLOSED, closingSeen), {
            error: statusError,
          }).then((ok) => ok && closeThis());
        }}
      />
    </>
  );
}
