import { Avatar, Chip, Grid, ListItem, ListItemAvatar, Typography } from '@mui/material';
import { type ReactNode } from 'react';

import { Counter } from '~/components';
import { type HandLog, type Player } from '~/models';

export interface ChangeEvent {
  log: HandLog;
  player: Player;
}

export interface PlayerHandLogProps {
  log: HandLog;
  maxBidAndTricksWon?: number;
  onChange: (event: ChangeEvent) => void;
  player: Player;
  status: 'betting' | 'observing' | 'scoring';
}

export function PlayerHandLog({
  log,
  maxBidAndTricksWon,
  player,
  status,
  onChange,
}: PlayerHandLogProps): ReactNode {
  function handleChange(value: number): void {
    switch (status) {
      case 'betting':
        onChange({
          log: { ...log, bid: value },
          player,
        });
        break;

      case 'scoring':
        onChange({
          log: { ...log, tricksWon: value },
          player,
        });
        break;

      default:
      // do nothing
    }
  }

  return (
    <ListItem
      key={player.id}
      sx={(theme) => ({
        'position': 'relative',
        'transition': theme.transitions.create(['background-color', 'border-color']),
        'userSelect': 'none',
        'display': 'flex',
        'alignItems': 'center',
        'gap': 1,
        'borderRadius': 1,
        'border': 'transparent solid 1px',
        'px': 0.5,
        '&:hover': {
          borderColor: 'rgba(255, 155, 155, 0.7)',
          bgcolor: 'rgba(255, 155, 155, 0.4)',
          ...theme.applyStyles('dark', {
            borderColor: 'rgba(222, 222, 222, 0.5)',
            bgcolor: 'rgba(222, 222, 222, 0.2)',
          }),
        },
        '&:focus-within': {
          borderColor: 'rgba(255, 155, 155, 0.7)',
          bgcolor: 'rgba(255, 155, 155, 0.5)',
          ...theme.applyStyles('dark', {
            borderColor: 'rgba(222, 222, 222, 0.5)',
            bgcolor: 'rgba(222, 222, 222, 0.3)',
          }),
        },
      })}
    >
      <ListItemAvatar sx={{ minWidth: 48, display: ['none', 'block'] }}>
        <Avatar src={player.avatar} alt={`Avatar for ${player.name}`} />
      </ListItemAvatar>

      <Grid
        sx={{
          flex: 1,
          alignItems: 'center',
          gap: [0.5, 1, 2],
        }}
        container
      >
        <Grid size={false}>
          <Typography>{player.name}</Typography>
        </Grid>

        <Grid
          sx={{
            height: 12,
            borderBottom: '1px dotted #999',
          }}
          size="grow"
        />

        {status === 'scoring' && (
          <Grid size={false}>
            <Chip
              aria-label={`Palpite de ${player.name}: ${log.bid}`}
              color="info"
              label={`Palpite: ${log.bid}`}
              size="small"
              sx={{ color: 'common.white' }}
            />
          </Grid>
        )}

        <Grid size={false}>
          {status === 'observing' ? (
            <Chip sx={{ color: 'common.white', fontSize: '1rem' }} color="info" label={log.bid} />
          ) : (
            <Counter
              label={player.name}
              max={maxBidAndTricksWon}
              value={status === 'scoring' ? log.tricksWon : log.bid}
              onChange={handleChange}
            />
          )}
        </Grid>
      </Grid>
    </ListItem>
  );
}
