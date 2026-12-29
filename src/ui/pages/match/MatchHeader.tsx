import ShareOutlined from '@mui/icons-material/ShareOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { type Theme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useRef } from 'react';

import { type Connected } from '~/domain/presence';

import { useFeedback } from '../../components/Feedback';
import { StatusChip } from '../../components/StatusChip';
import { t } from '../../i18n/t';
import { useKeyHint } from '../../keyboard/KeyCap';
import { useLetterKeys } from '../../keyboard/useLetterKeys';
import { AppBarActions } from '../../layout/AppBarActions';
import { ConnectedCount } from './ConnectedCount';
import { matchUrl } from './matchUrl';
import { OwnerMenu } from './OwnerMenu';
import { hasShortcuts } from './shortcuts';
import { ShortcutsButton, type ShortcutsButtonProps } from './ShortcutsButton';

/**
 * From how wide the page is, in pixels, the actions fit beside the match's
 * name. It is the page that counts and not the screen, since the side panel can
 * leave little room on a wide one.
 */
const ROOM_FOR_ACTIONS = '@680';

export function MatchHeader({
  connected,
  onShowTable,
  tableShown,
  view,
}: ShortcutsButtonProps & {
  /**
   * `null` while it isn't known who is connected.
   */
  connected: Connected | null;
  onShowTable: () => void;
}): ReactNode {
  const { match } = view;
  const { notify } = useFeedback();
  const shareButtonRef = useRef<HTMLButtonElement>(null);
  const canShare = view.user !== null;
  const withShortcuts = hasShortcuts(view);
  const shareHint = useKeyHint('L', withShortcuts);
  // On a phone, sharing goes to the top bar as an icon and leaves the room below
  // the title to the match.
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));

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

  useLetterKeys(shareButtonRef, { L: withShortcuts ? () => share() : undefined });

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr) auto',
          sm: 'auto auto minmax(0, 1fr)',
          [ROOM_FOR_ACTIONS]: 'minmax(0, 1fr) auto auto',
        },
        // The actions sit at the right: of the title on a phone, where the status
        // needs the whole width, and of both lines where there is room. In between,
        // such as beside the scoreboard on a small laptop, they go below the title,
        // which would be left with too little room.
        gridTemplateAreas: {
          xs: '"status status" "title actions"',
          sm: '"status status status" "title title title" "actions shortcuts ."',
          [ROOM_FOR_ACTIONS]: '"status shortcuts actions" "title shortcuts actions"',
        },
        columnGap: 1,
        rowGap: 0.75,
        alignItems: 'center',
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ gridArea: 'status', alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}
      >
        <StatusChip status={match.status} />
        {view.isOwner && (
          <Typography variant="caption" sx={{ color: 'secondary.main', fontWeight: 700 }}>
            {t('match.youAreOwner')}
          </Typography>
        )}
        <ConnectedCount connected={connected} />
      </Stack>
      <Typography variant="h2" component="h1" sx={{ gridArea: 'title', overflowWrap: 'anywhere' }}>
        {match.name}
      </Typography>
      {/* On a phone it shows only once a key is used, in a row of its own that
        leaves the title its width. */}
      {withShortcuts && (
        <ShortcutsButton
          gridArea={{ xs: 'auto / 1 / auto / -1', sm: 'shortcuts' }}
          tableShown={tableShown}
          view={view}
        />
      )}
      <Stack direction="row" spacing={1} useFlexGap sx={{ gridArea: 'actions' }}>
        {canShare && phone && (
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
        )}
        {canShare && !phone && (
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
        {view.isOwner && <OwnerMenu view={view} onShowTable={onShowTable} />}
      </Stack>
    </Box>
  );
}
