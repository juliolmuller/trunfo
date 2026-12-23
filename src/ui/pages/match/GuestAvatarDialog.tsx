import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { type ReactNode, useState } from 'react';

import { setGuestAvatar } from '~/data/matches';
import { type MatchPlayer } from '~/domain/types';

import { AvatarPicker } from '../../components/AvatarPicker';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { useAction } from '../../components/useAction';
import { t } from '../../i18n/t';

export interface GuestAvatarDialogProps {
  /**
   * Returns a function that closes this opening of the dialog, and no later
   * one.
   */
  closer: () => () => void;
  matchId: string;
  onClose: () => void;
  open: boolean;
  /**
   * The guest, as the owner saw them on opening the dialog.
   */
  player: MatchPlayer;
}

/**
 * Where the owner chooses the avatar of a guest, who has no profile of their
 * own: a generated avatar, or their initials.
 */
export function GuestAvatarDialog({ open, ...props }: GuestAvatarDialogProps): ReactNode {
  return (
    <Dialog open={open} onClose={props.onClose} fullWidth maxWidth="xs">
      {/* Mounted only while open, so each opening starts from the saved avatar. */}
      {open && <GuestAvatarForm {...props} />}
    </Dialog>
  );
}

function GuestAvatarForm({
  closer,
  matchId,
  onClose,
  player,
}: Omit<GuestAvatarDialogProps, 'open'>): ReactNode {
  const { pending, run } = useAction();
  const [photoURL, setPhotoURL] = useState(player.photoURL);

  return (
    <>
      <DialogTitle>{t('players.avatar.title', { name: player.name })}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t('players.avatar.body', { name: player.name })}</DialogContentText>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
          <PlayerAvatar person={{ ...player, photoURL }} size={80} />
        </Box>
        <AvatarPicker
          disabled={pending}
          person={player}
          photoURL={photoURL}
          onChange={setPhotoURL}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          disabled={photoURL === player.photoURL}
          loading={pending}
          onClick={() => {
            const closeThis = closer();

            run(() => setGuestAvatar(matchId, player, photoURL)).then((ok) => ok && closeThis());
          }}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </>
  );
}
