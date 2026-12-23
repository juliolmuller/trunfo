import ShareOutlined from '@mui/icons-material/ShareOutlined';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useRef } from 'react';

import { useFeedback } from '../../components/Feedback';
import { StatusChip } from '../../components/StatusChip';
import { t } from '../../i18n/t';
import { useKeyHint } from '../../keyboard/KeyCap';
import { useLetterKeys } from '../../keyboard/useLetterKeys';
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

  const share = async (): Promise<void> => {
    const url = `${window.location.origin}/matches/${match.id}`;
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
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexShrink: 0 }}>
        <ShortcutsButton tableShown={tableShown} view={view} />
        <Button
          ref={shareButtonRef}
          variant="outlined"
          startIcon={<ShareOutlined />}
          onClick={() => share()}
          {...shareHint}
        >
          {t('match.share')}
        </Button>
        {view.isOwner && <OwnerMenu view={view} onManagePlayers={onManagePlayers} />}
      </Stack>
    </Stack>
  );
}
