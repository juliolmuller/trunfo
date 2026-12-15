import {
  AddCircleOutlined as AddIcon,
  GroupAdd as ChangePlayersIcon,
  CancelPresentation as EndIcon,
} from '@mui/icons-material';
import { Box, Button, Divider, Stack } from '@mui/material';
import { type ReactNode, useState } from 'react';

import { OverallScoreBoard, Section } from '~/components';
import { useAuth, useMatch } from '~/helpers';
import { type Match } from '~/models';

import { PrepareHandDialog } from './PrepareHandDialog';

export interface AwaitingViewProps {
  match: Match;
}

export function AwaitingView({ match }: AwaitingViewProps): ReactNode {
  const [isPreparingHand, setIsPreparingHand] = useState(false);
  const { user } = useAuth();
  const { endMatch, reopenPlayersJoining } = useMatch();
  const isMatchOwner = user?.id === match.createdBy;

  function handleEndMatch(): void {
    endMatch();
  }

  function handleChangePlayers(): void {
    reopenPlayersJoining();
  }

  function handlePrepareHand(): void {
    setIsPreparingHand(true);
  }

  return (
    <Section fullWidth maxWidth="sm">
      <Stack sx={{ gap: 3 }}>
        <OverallScoreBoard players={match.players} />

        {isMatchOwner && (
          <>
            <Divider />

            <Box
              sx={(theme) => ({
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-evenly',
                gap: 2,
                [theme.breakpoints.up('sm')]: {
                  flexDirection: 'row-reverse',
                },
              })}
            >
              <Button
                sx={(theme) => ({
                  [theme.breakpoints.down('sm')]: {
                    width: '100%',
                  },
                })}
                startIcon={<AddIcon />}
                onClick={handlePrepareHand}
              >
                Nova Partida
              </Button>

              <Button
                sx={(theme) => ({
                  [theme.breakpoints.down('sm')]: {
                    width: '100%',
                  },
                })}
                startIcon={<ChangePlayersIcon />}
                variant="outlined"
                onClick={handleChangePlayers}
              >
                Alterar Jogadores
              </Button>

              <Button
                sx={(theme) => ({
                  [theme.breakpoints.down('sm')]: {
                    width: '100%',
                  },
                })}
                startIcon={<EndIcon />}
                variant="text"
                onClick={handleEndMatch}
              >
                Encerrar Jogo
              </Button>
            </Box>
          </>
        )}
      </Stack>

      <PrepareHandDialog open={isPreparingHand} onClose={() => setIsPreparingHand(false)} />
    </Section>
  );
}
