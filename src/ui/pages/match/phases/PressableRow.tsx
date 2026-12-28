import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import { type ReactNode } from 'react';

import { ignoreHeldEnter } from '../../../keyboard/ignoreHeldEnter';
import { PlayerLinks } from '../PlayerLink';

/**
 * The line of a player in a list of the hand. With `onPress`, pressing it
 * anywhere but on `actions` acts on that player, so their name is not a link to
 * their page then (docs/decisions.md, D48).
 */
export function PressableRow({
  actions,
  badge,
  children,
  label,
  onPress,
}: {
  /**
   * The controls at the end of the line.
   */
  actions?: ReactNode;
  badge: ReactNode;
  children: ReactNode;
  /**
   * What pressing the line does, for a screen reader.
   */
  label: string;
  onPress?: () => void;
}): ReactNode {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', position: 'relative' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {onPress ? <PlayerLinks matchId={undefined}>{badge}</PlayerLinks> : badge}
      </Box>
      {children}
      {onPress && (
        // Beside the content instead of around it, which would hide the cards from
        // screen readers.
        <ButtonBase
          aria-label={label}
          onClick={onPress}
          onKeyDown={ignoreHeldEnter}
          sx={{
            'position': 'absolute',
            // Up to the edges of the list item, over its padding.
            'inset': (theme) => theme.spacing(-1.25, -1),
            'm': '0 !important',
            'zIndex': 1,
            'borderRadius': 1,
            '@media (hover: hover)': { '&:hover': { bgcolor: 'action.hover' } },
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        />
      )}
      {!!actions && <Stack sx={{ position: 'relative', zIndex: 2 }}>{actions}</Stack>}
    </Stack>
  );
}
