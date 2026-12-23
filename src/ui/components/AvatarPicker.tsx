import Refresh from '@mui/icons-material/Refresh';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import { type SxProps, type Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';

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
 * The seeds to offer: the current generated avatar, if there is one, then new
 * ones.
 */
function offeredSeeds(current: null | string): string[] {
  const generated = parseAvatarURL(current);

  return generated ? [generated.seed, ...newSeeds(CANDIDATES - 1)] : newSeeds(CANDIDATES);
}

interface PhotoOption {
  /**
   * Tells the option from the others of its group.
   */
  key: string;
  label: string;
  photoURL: null | string;
}

interface PhotoOptionsProps {
  disabled: boolean;
  /**
   * The id of the element that names the group.
   */
  labelledBy: string;
  onChange: (photoURL: null | string) => void;
  options: readonly PhotoOption[];
  person: { id: string; name: string };
  /**
   * The chosen photo, which may be in another group.
   */
  selected: null | string;
  size?: number;
  sx: SxProps<Theme>;
}

const ARROW_STEPS: Record<string, number | undefined> = {
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -1,
};

/**
 * Photos to choose from, each shown as the avatar it would be. A radio group:
 * one Tab stop, and the arrow keys choose the next or previous photo, going
 * round at the ends.
 */
function PhotoOptions({
  disabled,
  labelledBy,
  options,
  person,
  selected,
  onChange,
  size = 48,
  sx,
}: PhotoOptionsProps): ReactNode {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // The one option reached with Tab: the chosen one, or else the first.
  const tabStop = Math.max(
    options.findIndex((option) => option.photoURL === selected),
    0,
  );

  const chooseByArrow = (event: KeyboardEvent, index: number): void => {
    const step = ARROW_STEPS[event.key];
    const next = step && options[(index + step + options.length) % options.length];

    if (next) {
      event.preventDefault();
      onChange(next.photoURL);
      // Focus follows the selection, as in any radio group.
      buttons.current.get(next.key)?.focus();
    }
  };

  return (
    <Box role="radiogroup" aria-labelledby={labelledBy} sx={sx}>
      {options.map(({ key, label, photoURL }, index) => (
        <ButtonBase
          key={key}
          ref={(element: HTMLButtonElement | null) => {
            if (element) {
              buttons.current.set(key, element);
            } else {
              buttons.current.delete(key);
            }
          }}
          role="radio"
          aria-checked={photoURL === selected}
          aria-label={label}
          disabled={disabled}
          onClick={() => onChange(photoURL)}
          onKeyDown={(event) => chooseByArrow(event, index)}
          tabIndex={!disabled && index === tabStop ? 0 : -1}
          focusRipple
          sx={{
            borderRadius: '50%',
            p: '3px',
            border: 2,
            borderColor: photoURL === selected ? 'primary.main' : 'transparent',
            transition: 'border-color 120ms',
          }}
        >
          <PlayerAvatar person={{ ...person, photoURL }} size={size} />
        </ButtonBase>
      ))}
    </Box>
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
  const [seeds, setSeeds] = useState(() => offeredSeeds(photoURL));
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
      <PhotoOptions
        disabled={disabled}
        labelledBy={`${id}-photo`}
        options={[
          ...(accountPhotoURL
            ? [{ key: 'account', label: t('avatar.photo.account'), photoURL: accountPhotoURL }]
            : []),
          {
            key: 'none',
            label: hasAccount ? t('avatar.photo.none') : t('avatar.initials'),
            photoURL: null,
          },
        ]}
        person={person}
        selected={photoURL}
        onChange={onChange}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}
      />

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
      <PhotoOptions
        disabled={disabled}
        labelledBy={`${id}-generated`}
        options={shownSeeds.map((seed, index) => ({
          key: seed,
          label: t('avatar.option', { number: index + 1 }),
          photoURL: avatarURL(style, seed),
        }))}
        person={person}
        selected={photoURL}
        onChange={onChange}
        size={52}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, max-content)',
          justifyContent: 'space-between',
          gap: 0.5,
        }}
      />
      <Button
        startIcon={<Refresh />}
        onClick={() => setSeeds(offeredSeeds(photoURL))}
        disabled={disabled}
        sx={{ mt: 1 }}
      >
        {t('avatar.shuffle')}
      </Button>
    </>
  );
}
