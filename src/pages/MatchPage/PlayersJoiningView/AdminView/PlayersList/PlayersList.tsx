import { Box, Divider, Stack, Typography } from '@mui/material';
import { lazy, type ReactNode, Suspense } from 'react';

import { InProgressSpinner } from '~/components/InProgressSpinner';
import { type Player } from '~/models';

import { ActionControls } from './ActionControls';

const SortablePlayersList = lazy(async () => {
  const { SortablePlayersList } = await import('./SortablePlayersList');

  return { default: SortablePlayersList };
});

export interface PlayersListProps {
  players: Player[];
}

export function PlayersList({ players }: PlayersListProps): ReactNode {
  return (
    <Stack sx={{ height: 1 }}>
      <InProgressSpinner>Aguardando jogadores...</InProgressSpinner>

      {players.length > 0 && (
        <Box>
          <Divider>
            <Typography component="h6" variant="caption" sx={{ textTransform: 'uppercase' }}>
              Jogadores cadastrados
            </Typography>
          </Divider>

          <Suspense fallback={<InProgressSpinner>Carregando jogadores...</InProgressSpinner>}>
            <SortablePlayersList players={players} />
          </Suspense>
        </Box>
      )}

      <ActionControls />
    </Stack>
  );
}
