import ShareOutlined from '@mui/icons-material/ShareOutlined';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { type Theme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useRef } from 'react';

import { isSpectator } from '~/domain/permissions';

import { useFeedback } from '../../components/Feedback';
import { StatusChip } from '../../components/StatusChip';
import { t } from '../../i18n/t';
import { useKeyboard } from '../../keyboard/KeyboardProvider';
import { useKeyHint } from '../../keyboard/KeyCap';
import { useLetterKeys } from '../../keyboard/useLetterKeys';
import { AppBarActions } from '../../layout/AppBarActions';
import { matchUrl } from './matchUrl';
import { OwnerMenu } from './OwnerMenu';
import { ShortcutsButton, type ShortcutsButtonProps } from './ShortcutsButton';

export function MatchHeader({
  onManagePlayers,
  tableShown,
  view,
}: ShortcutsButtonProps & { onManagePlayers: () => void }): ReactNode {
  const { match } = view;
  const { notify } = useFeedback();
  const shareButtonRef = useRef<HTMLButtonElement>(null);
  const shareHint = useKeyHint('L');
  const { available, enabled } = useKeyboard();
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  // On a phone, sharing is all a spectator can do here, so it goes to the top
  // bar as an icon and leaves the room below the title to the match.
  const sharesFromAppBar = phone && isSpectator(match, view.user?.id);
  // The shortcuts button hears its key even while it is hidden, so an empty row
  // stays in the page and only gives up its room.
  const rowIsEmpty = sharesFromAppBar && !available && enabled;

  const share = async (): Promise<void> => {
    const url = matchUrl(match.id);
    const data = {
      title: t('match.share.title', { name: match.name }),
      text: t('match.share.text'),
      url,
    };

    if (navigator.share && navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
      } catch {
        // The person closed the share sheet.
      }

      return;
    }

    await navigator.clipboard.writeText(url);
    notify(t('match.share.copied'), 'success');
  };

  useLetterKeys(shareButtonRef, { L: () => share() });

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
    >
      <Stack spacing={0.75} sx={{ minWidth: 0 }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}
        >
          <StatusChip status={match.status} />
          {view.isOwner && (
            <Typography variant="caption" sx={{ color: 'secondary.main', fontWeight: 700 }}>
              {t('match.youAreOwner')}
            </Typography>
          )}
        </Stack>
        <Typography variant="h2" component="h1" sx={{ overflowWrap: 'anywhere' }}>
          {match.name}
        </Typography>
      </Stack>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ flexShrink: 0, display: rowIsEmpty ? 'none' : 'flex' }}
      >
        <ShortcutsButton tableShown={tableShown} view={view} />
        {sharesFromAppBar ? (
          <AppBarActions>
            <Tooltip title={t('match.share')}>
              <IconButton
                ref={shareButtonRef}
                color="primary"
                aria-label={t('match.share')}
                aria-keyshortcuts={shareHint['aria-keyshortcuts']}
                onClick={() => share()}
                sx={{ minWidth: 48, minHeight: 48 }}
              >
                <ShareOutlined />
              </IconButton>
            </Tooltip>
          </AppBarActions>
        ) : (
          <Button
            ref={shareButtonRef}
            variant="outlined"
            startIcon={<ShareOutlined />}
            onClick={() => share()}
            {...shareHint}
          >
            {t('match.share')}
          </Button>
        )}
        {view.isOwner && <OwnerMenu view={view} onManagePlayers={onManagePlayers} />}
      </Stack>
    </Stack>
  );
}
