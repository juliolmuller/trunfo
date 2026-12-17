import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { CardFan } from '../cards/CardFan';

/**
 * A friendly empty state: a small spread of face-down cards, a title and a
 * hint.
 */
export function EmptyState({
  title,
  body,
  action,
}: {
  action?: ReactNode;
  body?: string;
  title: string;
}): ReactNode {
  return (
    <Stack spacing={1.5} sx={{ alignItems: 'center', textAlign: 'center', py: 4, px: 2 }}>
      <CardFan
        cards={[{ faceDown: true }, { faceDown: true }, { faceDown: true }]}
        cardWidth={44}
        spread={12}
        sx={{ mb: 1 }}
      />
      <Typography variant="h4" component="p">
        {title}
      </Typography>
      {body && (
        <Typography variant="body2" sx={{ color: 'text.secondary', maxWidth: 360 }}>
          {body}
        </Typography>
      )}
      {action}
    </Stack>
  );
}
