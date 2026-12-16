import {
  Box,
  Button,
  Dialog,
  Divider,
  InputLabel,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { type ChangeEvent, type ReactNode, useMemo, useState } from 'react';

import { Counter, Section } from '~/components';
import { CARDS_COUNT } from '~/config';
import { useMatch } from '~/helpers';
import { type Player } from '~/models';

interface PrepareHandDialogProps {
  onClose: () => void;
  open: boolean;
}

const DEFAULT_CARDS_PER_HAND = 1;

export function PrepareHandDialog({ open, onClose }: PrepareHandDialogProps): ReactNode {
  const [cardsPerHand, setCardsPerHand] = useState(DEFAULT_CARDS_PER_HAND);
  const [selectedLeadPlayer, setSelectedLeadPlayer] = useState<Player['id']>();
  const { activeMatchHands, activeMatchPlayers, createHand } = useMatch();
  const suggestedLeadPlayer = useMemo(() => {
    const latestHand = activeMatchHands.length
      ? activeMatchHands.reduce((latest, hand) =>
          latest.createdAt > hand.createdAt ? latest : hand,
        )
      : undefined;
    const lastLeadPlayerIndex = activeMatchPlayers.findIndex(
      ({ id }) => id === latestHand?.leadPlayer,
    );
    const playersCount = activeMatchPlayers.length;

    if (!playersCount) {
      return '';
    }

    const wasLastInTheList = lastLeadPlayerIndex === playersCount - 1;

    return wasLastInTheList
      ? activeMatchPlayers[0].id
      : activeMatchPlayers[lastLeadPlayerIndex + 1].id;
  }, [activeMatchHands, activeMatchPlayers]);
  const leadPlayer = selectedLeadPlayer ?? suggestedLeadPlayer;
  const maxCardsPerPlayer = Math.floor(CARDS_COUNT / activeMatchPlayers.length);
  const minCardsPerPlayer = 1;
  const hasErrors =
    !leadPlayer || cardsPerHand < minCardsPerPlayer || cardsPerHand > maxCardsPerPlayer;

  function resetForm(): void {
    setCardsPerHand(DEFAULT_CARDS_PER_HAND);
    setSelectedLeadPlayer(undefined);
  }

  function handleClose(): void {
    resetForm();
    onClose();
  }

  function handleChangeLeadPlayer(event: ChangeEvent<HTMLInputElement>): void {
    setSelectedLeadPlayer(event.target.value);
  }

  async function handleStartBids(): Promise<void> {
    if (hasErrors) {
      return;
    }

    try {
      await createHand({ leadPlayer, cardsPerHand });
      resetForm();
    } catch {
      // Keep the chosen values so the owner can retry.
    }
  }

  return (
    <Dialog open={open} onClose={handleClose}>
      <Section sx={{ my: 0 }} fullWidth maxWidth="sm" title="Configurar a próxima partida">
        <Stack sx={{ gap: 3 }}>
          <TextField
            label="Primeiro jogador"
            select
            value={leadPlayer}
            onChange={handleChangeLeadPlayer}
          >
            {activeMatchPlayers.map(({ id, name }) => (
              <MenuItem key={id} value={id}>
                {name}
              </MenuItem>
            ))}
          </TextField>

          <Box
            sx={(theme) => ({
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 3,
              [theme.breakpoints.up('sm')]: {
                flexDirection: 'row',
              },
            })}
          >
            <InputLabel htmlFor="cardsPerHand" sx={{ whiteSpace: 'wrap' }}>
              Quantas cartas serão dadas a cada jogador?
            </InputLabel>

            <Counter
              id="cardsPerHand"
              label="cartas por jogador"
              max={maxCardsPerPlayer}
              min={minCardsPerPlayer}
              value={cardsPerHand}
              onChange={setCardsPerHand}
              onPressEnter={handleStartBids}
            />
          </Box>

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
              disabled={hasErrors}
              onClick={handleStartBids}
            >
              Registrar Apostas
            </Button>

            <Button
              sx={(theme) => ({
                [theme.breakpoints.down('sm')]: {
                  width: '100%',
                },
              })}
              variant="text"
              onClick={handleClose}
            >
              Cancelar
            </Button>
          </Box>
        </Stack>
      </Section>
    </Dialog>
  );
}
