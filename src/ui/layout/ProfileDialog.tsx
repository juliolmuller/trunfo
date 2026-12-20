import Refresh from '@mui/icons-material/Refresh';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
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
import {
  AVATAR_STYLES,
  avatarSeed,
  type AvatarStyle,
  avatarURL,
  isValidProfileName,
  parseAvatarURL,
} from '~/domain/profile';
import { MAX_NAME_LENGTH } from '~/domain/settings';
import { type User } from '~/domain/types';

import { useAction } from '../components/useAction';
import { type MessageKey, t, tp } from '../i18n/t';

/**
 * How many generated avatars are offered at a time.
 */
const CANDIDATES = 8;

function newSeeds(count: number): string[] {
  return Array.from({ length: count }, () => avatarSeed(Math.random));
}

/**
 * The seeds first offered: the user's current generated avatar, if they have
 * one, then new ones.
 */
function initialSeeds(current: null | string): string[] {
  const generated = parseAvatarURL(current);

  return generated ? [generated.seed, ...newSeeds(CANDIDATES - 1)] : newSeeds(CANDIDATES);
}

interface PhotoOptionProps {
  disabled: boolean;
  label: string;
  name: string;
  onSelect: () => void;
  photoURL: null | string;
  selected: boolean;
  size?: number;
}

/**
 * One photo to choose, shown as the avatar it would be, marked when selected.
 */
function PhotoOption({
  disabled,
  label,
  name,
  photoURL,
  selected,
  onSelect,
  size = 48,
}: PhotoOptionProps): ReactNode {
  return (
    <ButtonBase
      role="radio"
      aria-checked={selected}
      aria-label={label}
      disabled={disabled}
      onClick={onSelect}
      focusRipple
      sx={{
        borderRadius: '50%',
        p: '3px',
        border: 2,
        borderColor: selected ? 'primary.main' : 'transparent',
        transition: 'border-color 120ms',
      }}
    >
      <Avatar
        src={photoURL ?? undefined}
        alt=""
        slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
        sx={{ width: size, height: size, bgcolor: photoURL ? 'action.hover' : undefined }}
      >
        {name.charAt(0)}
      </Avatar>
    </ButtonBase>
  );
}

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
  const [styleDraft, setStyleDraft] = useState<AvatarStyle | null>(null);
  const [seeds, setSeeds] = useState(() => initialSeeds(user.photoURL));
  const name = nameDraft ?? user.name;
  const photoURL = photoDraft ? photoDraft.url : user.photoURL;
  const generated = parseAvatarURL(photoURL);
  const style = styleDraft ?? generated?.style ?? AVATAR_STYLES[0];
  // The chosen generated avatar stays on offer, whatever seeds are shown.
  const shownSeeds =
    generated && !seeds.includes(generated.seed)
      ? [generated.seed, ...seeds.slice(0, CANDIDATES - 1)]
      : seeds;
  const nameValid = isValidProfileName(name);
  const shownName = name.trim() || user.name;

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
          <Avatar
            src={photoURL ?? undefined}
            alt=""
            slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
            sx={{
              width: 64,
              height: 64,
              fontSize: 28,
              bgcolor: photoURL ? 'action.hover' : undefined,
            }}
          >
            {shownName.charAt(0)}
          </Avatar>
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

        <Typography variant="subtitle2" component="h3" sx={{ mt: 3, mb: 1 }} id="profile-photo">
          {t('profile.photo')}
        </Typography>
        <Stack
          role="radiogroup"
          aria-labelledby="profile-photo"
          direction="row"
          sx={{ flexWrap: 'wrap', gap: 0.5 }}
        >
          {user.accountPhotoURL && (
            <PhotoOption
              disabled={pending}
              label={t('profile.photo.account')}
              name={shownName}
              photoURL={user.accountPhotoURL}
              selected={photoURL === user.accountPhotoURL}
              onSelect={() => setPhotoDraft({ url: user.accountPhotoURL })}
            />
          )}
          <PhotoOption
            disabled={pending}
            label={t('profile.photo.none')}
            name={shownName}
            photoURL={null}
            selected={photoURL === null}
            onSelect={() => setPhotoDraft({ url: null })}
          />
        </Stack>

        <Typography variant="subtitle2" component="h3" sx={{ mt: 3, mb: 1 }} id="profile-style">
          {t('profile.photo.generated')}
        </Typography>
        <Stack
          role="group"
          aria-label={t('profile.style')}
          direction="row"
          sx={{ flexWrap: 'wrap', gap: 1, mb: 1.5 }}
        >
          {AVATAR_STYLES.map((option) => (
            <Chip
              key={option}
              label={t(`profile.style.${option}` as MessageKey)}
              color={option === style ? 'primary' : 'default'}
              variant={option === style ? 'filled' : 'outlined'}
              aria-pressed={option === style}
              disabled={pending}
              onClick={() => setStyleDraft(option)}
            />
          ))}
        </Stack>
        <Box
          role="radiogroup"
          aria-labelledby="profile-style"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, max-content)',
            justifyContent: 'space-between',
            gap: 0.5,
          }}
        >
          {shownSeeds.map((seed, index) => {
            const url = avatarURL(style, seed);

            return (
              <PhotoOption
                disabled={pending}
                key={seed}
                label={t('profile.avatar', { number: index + 1 })}
                name={shownName}
                photoURL={url}
                selected={photoURL === url}
                onSelect={() => setPhotoDraft({ url })}
                size={52}
              />
            );
          })}
        </Box>
        <Button
          startIcon={<Refresh />}
          onClick={() => setSeeds(newSeeds(CANDIDATES))}
          disabled={pending}
          sx={{ mt: 1 }}
        >
          {t('profile.shuffle')}
        </Button>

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
