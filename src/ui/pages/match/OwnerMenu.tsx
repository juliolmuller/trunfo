import DeveloperModeOutlined from '@mui/icons-material/DeveloperModeOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import GroupOutlined from '@mui/icons-material/GroupOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import SyncAltOutlined from '@mui/icons-material/SyncAltOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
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
import { type ReactNode, useMemo, useRef, useState } from 'react';

import { useMyMatches } from '~/data/hooks';
import {
  cancelOwnershipOffer,
  InvalidRecordError,
  OfferGoneError,
  offerOwnership,
  type SeenState,
  setStatus,
  SettingsLockedError,
  StaleHandError,
  updateMatchDetails,
} from '~/data/matches';
import { ownershipCandidates } from '~/domain/ownership';
import { previousPhase } from '~/domain/phases';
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
import { type MatchView } from './types';

type DialogKey = 'close' | 'settings' | 'status' | 'transfer';

interface DialogProps {
  /**
   * Closes this opening of the dialog, once a save started now succeeds.
   */
  closer: () => () => void;
  onClose: () => void;
  view: MatchView;
}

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

/**
 * Marks what only the development server shows.
 */
function DevBadge(): ReactNode {
  return (
    <Chip
      color="warning"
      icon={<DeveloperModeOutlined />}
      label={t('dev.badge')}
      size="small"
      sx={{ ml: 1 }}
    />
  );
}

function StatusDialog({ view, onClose, closer }: DialogProps): ReactNode {
  const { pending, run } = useAction();
  const [status, setValue] = useState<MatchStatus>(view.match.status);
  // The state the owner saw on opening, which the change is bound to.
  const [seen] = useState(() => seenState(view));

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        {t('owner.changeStatus.title')}
        <DevBadge />
      </DialogTitle>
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

function SettingsDialog({ view, onClose, closer }: DialogProps): ReactNode {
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
 * Offers the match to a user who played in any of the owner's matches, or
 * withdraws the pending offer. The match stays the owner's until the user
 * accepts (docs/decisions.md#d15-ownership-passes-through-an-offer). The
 * players of this match are always candidates, even while or if the owner's
 * other matches fail to load.
 */
function TransferDialog({ view, onClose, closer }: DialogProps): ReactNode {
  const offering = useAction();
  const canceling = useAction();
  const { matches, error } = useMyMatches(view.match.owner);
  const candidates = useMemo(
    () => ownershipCandidates([view.match, ...(error ? [] : (matches ?? []))], view.match.owner),
    [error, matches, view.match],
  );
  const busy = offering.pending || canceling.pending;
  const offer = view.match.offer;
  const [picked, setPicked] = useState('');
  const target = candidates.some((candidate) => candidate.userId === picked)
    ? picked
    : (candidates.find((candidate) => candidate.userId !== offer?.userId)?.userId ?? '');
  const chosen = candidates.find((candidate) => candidate.userId === target);
  const loading = matches === undefined && !error;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('owner.transfer.title')}</DialogTitle>
      <DialogContent>
        {offer && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              <Button
                color="inherit"
                size="small"
                loading={canceling.pending}
                disabled={busy || !offer.madeAt}
                onClick={() =>
                  canceling.run(() => cancelOwnershipOffer(view.match.id, offer), {
                    success: t('owner.transfer.canceled'),
                    error: (error) =>
                      error instanceof OfferGoneError
                        ? t('owner.transfer.gone')
                        : t('match.actionError'),
                  })
                }
              >
                {t('owner.transfer.cancel')}
              </Button>
            }
          >
            {t('owner.transfer.pending', { name: offer.name })}
          </Alert>
        )}
        {error && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {t('owner.transfer.loadError')}
          </Alert>
        )}
        <DialogContentText sx={{ mb: 2 }}>
          {loading || candidates.length ? t('owner.transfer.body') : t('owner.transfer.empty')}
        </DialogContentText>
        {candidates.length > 0 && (
          <TextField
            select
            label={t('owner.transfer.label')}
            value={target}
            onChange={(event) => setPicked(event.target.value)}
          >
            {candidates.map((candidate) => (
              <MenuItem key={candidate.userId} value={candidate.userId}>
                {candidate.name}
              </MenuItem>
            ))}
          </TextField>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={offering.pending}
          disabled={busy || !chosen || chosen.userId === offer?.userId}
          onClick={() => {
            if (!chosen) {
              return;
            }

            const closeThis = closer();

            offering
              .run(() => offerOwnership(view.match.id, chosen), {
                success: t('owner.transfer.sent', { name: chosen.name }),
              })
              .then((ok) => ok && closeThis());
          }}
        >
          {t('owner.transfer.submit')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * The owner's less frequent actions: settings, the players between hands, going
 * back a phase, ownership and closing. The development server also sets the
 * status by hand
 * (docs/decisions.md#d40-setting-the-status-by-hand-is-a-development-tool).
 * `onShowTable` runs once the owner's next step is at the table: the players to
 * manage, or the phase they went back to.
 */
export function OwnerMenu({
  view,
  onShowTable,
}: {
  onShowTable: () => void;
  view: MatchView;
}): ReactNode {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogs = useDialog<DialogKey>();
  const { dialog } = dialogs;
  const { pending, run } = useAction();
  const reopening = useAction();
  const goingBack = useAction();
  const previous = previousPhase(view.match);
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
      .then((ok) => ok && onShowTable());
  };

  // What was recorded in the phase left stays as it is.
  const goBackTo = (phase: MatchStatus): void => {
    setAnchor(null);
    goingBack
      .run(() => setStatus(view.match.id, phase, seenState(view)), { error: statusError })
      .then((ok) => ok && onShowTable());
  };

  const onLetter = useLetterKeys(
    buttonRef,
    closed
      ? {}
      : {
          C: () => open('settings'),
          E: () => open('close'),
          J: betweenHands && !reopening.pending ? managePlayers : undefined,
          S: import.meta.env.DEV ? () => open('status') : undefined,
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
        {previous && (
          <MenuItem disabled={goingBack.pending} onClick={() => goBackTo(previous)}>
            <ListItemIcon>
              <UndoOutlined fontSize="small" />
            </ListItemIcon>
            {t(`owner.backTo.${previous}`)}
          </MenuItem>
        )}
        {import.meta.env.DEV && !closed && (
          <MenuItem onClick={() => open('status')}>
            <ListItemIcon>
              <SyncAltOutlined fontSize="small" />
            </ListItemIcon>
            {t('owner.changeStatus')}
            <DevBadge />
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

      {import.meta.env.DEV && dialog === 'status' && (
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
        body={
          <>
            {view.currentHand && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {t('owner.close.openHand', { number: view.currentHand.index + 1 })}
              </Alert>
            )}
            {t('owner.close.body')}
          </>
        }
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
