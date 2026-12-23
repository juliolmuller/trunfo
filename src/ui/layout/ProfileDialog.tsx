import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { ProfileNotInMatchesError, saveProfile } from '~/data/profile';
import { isValidProfileName } from '~/domain/profile';
import { MAX_NAME_LENGTH } from '~/domain/settings';
import { type User } from '~/domain/types';

import { AvatarPicker } from '../components/AvatarPicker';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { useAction } from '../components/useAction';
import { t, tp } from '../i18n/t';

export interface ProfileDialogProps {
  onClose: () => void;
  open: boolean;
  user: User;
}

/**
 * Edits the name and photo the user shows in matches. The photo is the sign-in
 * account's, none, or an avatar generated from a random seed in one of the
 * offered styles.
 */
export function ProfileDialog({ open, onClose, user }: ProfileDialogProps): ReactNode {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      {/* Mounted only while open, so each opening starts from the saved profile. */}
      {open && <ProfileForm user={user} onClose={onClose} />}
    </Dialog>
  );
}

function ProfileForm({ user, onClose }: Omit<ProfileDialogProps, 'open'>): ReactNode {
  const { pending, run } = useAction();
  // A field the user has not touched follows the saved profile, which may
  // still change while the form is open, as when the server's copy replaces
  // the device's. Saving then never writes back a value the user didn't pick.
  const [nameDraft, setNameDraft] = useState<null | string>(null);
  const [photoDraft, setPhotoDraft] = useState<{ url: null | string } | null>(null);
  const name = nameDraft ?? user.name;
  const photoURL = photoDraft ? photoDraft.url : user.photoURL;
  const nameValid = isValidProfileName(name);
  const person = { id: user.id, name: name.trim() || user.name };

  // A save finishing after this form was closed, maybe while a new one is
  // open, must not close that one.
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const save = (): void => {
    const changes = {
      ...(nameDraft === null ? {} : { name: nameDraft }),
      ...(photoDraft ? { photoURL: photoDraft.url } : {}),
    };

    const saving = async (): Promise<void> => {
      try {
        await saveProfile(user.id, changes, { name: user.name, photoURL: user.photoURL });
      } catch (error) {
        // The profile was saved: from now on the form shows it as stored, so
        // saving again only retries the matches and never brings back a choice
        // replaced meanwhile in another session. Nothing can be edited while
        // it saves, so these drafts are the ones that were submitted.
        if (error instanceof ProfileNotInMatchesError && mounted.current) {
          setNameDraft(null);
          setPhotoDraft(null);
        }

        throw error;
      }
    };

    run(saving, {
      success: t('profile.saved'),
      error: (error) =>
        error instanceof ProfileNotInMatchesError
          ? error.failedMatches === null
            ? t('profile.matchesError')
            : tp('profile.matchesError', error.failedMatches)
          : t('profile.saveError'),
    }).then((ok) => ok && mounted.current && onClose());
  };

  return (
    <>
      <DialogTitle>{t('profile.title')}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t('profile.body')}</DialogContentText>

        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mt: 2 }}>
          <PlayerAvatar person={{ ...person, photoURL }} size={64} />
          <TextField
            autoFocus
            fullWidth
            label={t('profile.name')}
            value={name}
            onChange={(event) => setNameDraft(event.target.value)}
            disabled={pending}
            error={!nameValid}
            helperText={nameValid ? undefined : t('profile.nameRequired')}
            slotProps={{ htmlInput: { maxLength: MAX_NAME_LENGTH } }}
          />
        </Stack>

        <AvatarPicker
          accountPhotoURL={user.accountPhotoURL}
          disabled={pending}
          person={person}
          photoURL={photoURL}
          onChange={(url) => setPhotoDraft({ url })}
        />

        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 2 }}>
          {t('profile.note')}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="contained" disabled={!nameValid} loading={pending} onClick={save}>
          {t('common.save')}
        </Button>
      </DialogActions>
    </>
  );
}
