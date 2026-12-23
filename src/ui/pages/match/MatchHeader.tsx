import ShareOutlined from '@mui/icons-material/ShareOutlined';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { useFeedback } from '../../components/Feedback';
import { StatusChip } from '../../components/StatusChip';
import { t } from '../../i18n/t';
import { OwnerMenu } from './OwnerMenu';
import { ShortcutsButton } from './ShortcutsButton';
import { type MatchView } from './types';

export function MatchHeader({
  view,
  onManagePlayers,
}: {
  onManagePlayers: () => void;
  view: MatchView;
}): ReactNode {
  const { match } = view;
  const { notify } = useFeedback();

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
        <ShortcutsButton view={view} />
        <Button variant="outlined" startIcon={<ShareOutlined />} onClick={() => share()}>
          {t('match.share')}
        </Button>
        {view.isOwner && <OwnerMenu view={view} onManagePlayers={onManagePlayers} />}
      </Stack>
    </Stack>
  );
}
