import MoreHoriz from '@mui/icons-material/MoreHoriz';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { type ReactNode, useState } from 'react';

import { cancelHand } from '~/data/matches';
import { type Hand } from '~/domain/types';

import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { useAction } from '../../../components/useAction';
import { useDialog } from '../../../components/useDialog';
import { t } from '../../../i18n/t';
import { type MatchView } from '../types';

/**
 * Rare actions on the hand in progress, such as discarding a hand dealt by
 * mistake.
 */
export function OwnerHandMenu({ view, hand }: { hand: Hand; view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const dialogs = useDialog<'cancel'>();

  return (
    <>
      <IconButton
        aria-label={t('common.more')}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ border: 1, borderColor: 'divider' }}
      >
        <MoreHoriz />
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            setAnchor(null);
            dialogs.open('cancel');
          }}
        >
          {t('owner.cancelHand')}
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={dialogs.dialog === 'cancel'}
        title={t('owner.cancelHand.title')}
        body={t('owner.cancelHand.body')}
        confirmLabel={t('owner.cancelHand.submit')}
        destructive
        pending={pending}
        onClose={dialogs.close}
        onConfirm={() => {
          const closeThis = dialogs.closer();

          run(() => cancelHand(view.match.id, hand.id)).then((ok) => ok && closeThis());
        }}
      />
    </>
  );
}
