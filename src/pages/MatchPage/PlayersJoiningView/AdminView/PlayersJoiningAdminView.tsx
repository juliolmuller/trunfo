import { Grid } from '@mui/material';
import { type ReactNode } from 'react';

import { Section } from '~/components';
import { type Match } from '~/models';

import { PlayersList } from './PlayersList';
import { QRCode } from './QRCode';

export interface PlayersJoiningAdminViewProps {
  match: Match;
}

export function PlayersJoiningAdminView({
  match: { key, players },
}: PlayersJoiningAdminViewProps): ReactNode {
  return (
    <Section fullWidth maxWidth="inherit">
      <Grid container spacing={2}>
        <Grid
          size={{
            xs: 12,
            md: 5,
          }}
        >
          <QRCode matchKey={key} />
        </Grid>

        <Grid
          size={{
            xs: 12,
            md: 7,
          }}
        >
          <PlayersList players={players} />
        </Grid>
      </Grid>
    </Section>
  );
}
