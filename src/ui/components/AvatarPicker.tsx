import Refresh from '@mui/icons-material/Refresh';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useId, useState } from 'react';

import {
  AVATAR_STYLES,
  avatarSeed,
  type AvatarStyle,
  avatarURL,
  parseAvatarURL,
} from '~/domain/profile';

import { type MessageKey, t } from '../i18n/t';
import { PlayerAvatar } from './PlayerAvatar';

/**
 * How many generated avatars are offered at a time.
 */
const CANDIDATES = 8;

function newSeeds(count: number): string[] {
  return Array.from({ length: count }, () => avatarSeed(Math.random));
}

/**
 * The seeds first offered: the current generated avatar, if there is one, then
 * new ones.
 */
function initialSeeds(current: null | string): string[] {
  const generated = parseAvatarURL(current);

  return generated ? [generated.seed, ...newSeeds(CANDIDATES - 1)] : newSeeds(CANDIDATES);
}

interface PhotoOptionProps {
  disabled: boolean;
  label: string;
  onSelect: () => void;
  person: { id: string; name: string };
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
  person,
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
      <PlayerAvatar person={{ ...person, photoURL }} size={size} />
    </ButtonBase>
  );
}

export interface AvatarPickerProps {
  /**
   * The photo of the person's sign-in account, offered when it has one. Left
   * out for a person without an account, who can only go back to their
   * initials.
   */
  accountPhotoURL?: null | string;
  disabled: boolean;
  onChange: (photoURL: null | string) => void;
  person: { id: string; name: string };
  /**
   * The chosen photo, or `null` for the person's initials.
   */
  photoURL: null | string;
}

/**
 * Chooses the avatar of a person: their account's photo, none (their initials),
 * or an avatar generated from a random seed in one of the offered styles.
 */
export function AvatarPicker({
  accountPhotoURL,
  disabled,
  onChange,
  person,
  photoURL,
}: AvatarPickerProps): ReactNode {
  const id = useId();
  const hasAccount = accountPhotoURL !== undefined;
  const [styleDraft, setStyleDraft] = useState<AvatarStyle | null>(null);
  const [seeds, setSeeds] = useState(() => initialSeeds(photoURL));
  const generated = parseAvatarURL(photoURL);
  const style = styleDraft ?? generated?.style ?? AVATAR_STYLES[0];
  // The chosen generated avatar stays on offer, whatever seeds are shown.
  const shownSeeds =
    generated && !seeds.includes(generated.seed)
      ? [generated.seed, ...seeds.slice(0, CANDIDATES - 1)]
      : seeds;

  return (
    <>
      <Typography variant="subtitle2" component="h3" sx={{ mt: 3, mb: 1 }} id={`${id}-photo`}>
        {hasAccount ? t('avatar.photo') : t('avatar.initials')}
      </Typography>
      <Stack
        role="radiogroup"
        aria-labelledby={`${id}-photo`}
        direction="row"
        sx={{ flexWrap: 'wrap', gap: 0.5 }}
      >
        {accountPhotoURL && (
          <PhotoOption
            disabled={disabled}
            label={t('avatar.photo.account')}
            person={person}
            photoURL={accountPhotoURL}
            selected={photoURL === accountPhotoURL}
            onSelect={() => onChange(accountPhotoURL)}
          />
        )}
        <PhotoOption
          disabled={disabled}
          label={hasAccount ? t('avatar.photo.none') : t('avatar.initials')}
          person={person}
          photoURL={null}
          selected={photoURL === null}
          onSelect={() => onChange(null)}
        />
      </Stack>

      <Typography variant="subtitle2" component="h3" sx={{ mt: 3, mb: 1 }} id={`${id}-generated`}>
        {t('avatar.generated')}
      </Typography>
      <Stack
        role="group"
        aria-label={t('avatar.style')}
        direction="row"
        sx={{ flexWrap: 'wrap', gap: 1, mb: 1.5 }}
      >
        {AVATAR_STYLES.map((option) => (
          <Chip
            key={option}
            label={t(`avatar.style.${option}` as MessageKey)}
            color={option === style ? 'primary' : 'default'}
            variant={option === style ? 'filled' : 'outlined'}
            aria-pressed={option === style}
            disabled={disabled}
            onClick={() => setStyleDraft(option)}
          />
        ))}
      </Stack>
      <Box
        role="radiogroup"
        aria-labelledby={`${id}-generated`}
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
              disabled={disabled}
              key={seed}
              label={t('avatar.option', { number: index + 1 })}
              person={person}
              photoURL={url}
              selected={photoURL === url}
              onSelect={() => onChange(url)}
              size={52}
            />
          );
        })}
      </Box>
      <Button
        startIcon={<Refresh />}
        onClick={() => setSeeds(newSeeds(CANDIDATES))}
        disabled={disabled}
        sx={{ mt: 1 }}
      >
        {t('avatar.shuffle')}
      </Button>
    </>
  );
}
