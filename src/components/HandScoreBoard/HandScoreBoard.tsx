import { DeleteForeverOutlined as DeleteIcon, PlayArrow as PlayIcon } from '@mui/icons-material';
import {
  Box,
  Button,
  ClickAwayListener,
  Divider,
  List,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { type ReactNode, useMemo, useRef, useState } from 'react';

import { type HandLog, type Player } from '~/models';

import { type ChangeEvent, PlayerHandLog } from './PlayerHandLog';

export { type ChangeEvent };

export interface DoneEvent {
  log: HandLog;
  nextPlayer: Player;
  player: Player;
}

export interface HandObservingProps {
  onChange?: (event: ChangeEvent) => void;
  onDone?: (event: DoneEvent) => void;
  status?: 'observing';
}

export interface HandUpdatingProps {
  onChange: (event: ChangeEvent) => void;
  onDone: (event: DoneEvent) => void;
  status: 'betting' | 'scoring';
}

export type HandScoreBoardProps = {
  bidSum: number;
  cardsPerHand: number;
  error?: string;
  logs: HandLog[];
  onCancel: () => void;
  onFinish: () => void;
  players: Player[];
  playerTurn?: Player['id'];
  title: string;
} & (HandObservingProps | HandUpdatingProps);

export function HandScoreBoard({
  bidSum,
  error,
  logs,
  players,
  // TODO: review implementation
  // playerTurn,
  cardsPerHand,
  status = 'observing',
  title,
  onCancel,
  onChange,
  onDone,
  onFinish,
}: HandScoreBoardProps): ReactNode {
  const [isTooltipOpen, setTooltipOpen] = useState(false);
  const previousPlayer = useRef<Player['id']>(undefined);
  // TODO: review implementation
  // const bidSum = useMemo(() => {
  //   return logs.reduce((count, log) => count + log.bid, 0)
  // }, [logs])
  const playersMap = useMemo(() => {
    const playersEntries = players.map((player) => [player.id, player] as const);

    return new Map(playersEntries);
  }, [players]);

  function handleChange({ log, player }: ChangeEvent): void {
    if (!onChange) {
      return;
    }

    const playerIndex = players.indexOf(player);
    const nextPlayerIndex = (playerIndex + 1) % players.length;
    const nextPlayer = players[nextPlayerIndex];

    onChange({ log, player });

    if (previousPlayer.current !== player.id) {
      onDone?.({ log, player, nextPlayer });
    }
  }

  function handleStartHand(): void {
    if (error) {
      setTooltipOpen(true);
      return;
    }

    onFinish();
  }

  return (
    <Stack sx={{ gap: 3 }}>
      <Typography variant="h5" sx={{ textAlign: 'center' }}>
        {title}
      </Typography>

      <List dense>
        {logs.map((log) => (
          <PlayerHandLog
            key={log.id}
            log={log}
            maxBidAndTricksWon={cardsPerHand}
            player={playersMap.get(log.player) as Player}
            status={status}
            onChange={handleChange}
          />
        ))}
      </List>

      <Typography variant="caption" align="center">
        Número de rodadas: <b>{cardsPerHand}</b> | Total de apostas: <b>{bidSum}</b>
      </Typography>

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
        <ClickAwayListener onClickAway={() => setTooltipOpen(false)}>
          <Tooltip
            open={isTooltipOpen}
            title={error || null}
            slotProps={{
              popper: {
                disablePortal: true,
              },
            }}
            onClose={() => setTooltipOpen(false)}
          >
            <Button
              sx={(theme) => ({
                [theme.breakpoints.down('sm')]: {
                  width: '100%',
                },
              })}
              startIcon={<PlayIcon />}
              onClick={handleStartHand}
            >
              Iniciar Partida
            </Button>
          </Tooltip>
        </ClickAwayListener>

        <Button
          sx={(theme) => ({
            [theme.breakpoints.down('sm')]: {
              width: '100%',
            },
          })}
          startIcon={<DeleteIcon />}
          variant="text"
          onClick={() => onCancel()}
        >
          Cancelar Partida
        </Button>
      </Box>
    </Stack>
  );
}
