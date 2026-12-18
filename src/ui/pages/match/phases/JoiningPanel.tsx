import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlineOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { joinMatch, startMatch } from '~/data/matches';
import { canJoin } from '~/domain/permissions';
import { activePlayers, hasRoomForPlayer } from '~/domain/players';
import { MAX_PLAYERS, MIN_PLAYERS } from '~/domain/settings';

import { CardFan } from '../../../cards/CardFan';
import { useAction } from '../../../components/useAction';
import { t, tp } from '../../../i18n/t';
import { useSignIn } from '../../../layout/AccountMenu';
import { suitForSeat } from '../../../theme/theme';
import { PlayersSection } from '../PlayersSection';
import { type MatchView } from '../types';

export function JoiningPanel({ view }: { view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const signIn = useSignIn();
  const { match, user } = view;
  const count = activePlayers(match.players).length;
  const missing = Math.max(0, MIN_PLAYERS - count);

  const start = (): void => {
    run(() => startMatch(match.id));
  };

  return (
    <Stack spacing={2}>
      <Card
        sx={{
          bgcolor: 'felt.main',
          color: 'felt.contrastText',
          borderColor: 'transparent',
          overflow: 'hidden',
        }}
      >
        <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { sm: 'center' } }}
          >
            <CardFan
              cards={
                count === 0
                  ? [{ faceDown: true }]
                  : activePlayers(match.players)
                      .slice(0, 6)
                      .map((player) => ({ value: player.seat, suit: suitForSeat(player.seat) }))
              }
              cardWidth={44}
              dealt
              sx={{ mx: { xs: 'auto', sm: 0 }, flexShrink: 0 }}
            />
            <Stack spacing={1.5} sx={{ flex: 1 }}>
              <Typography variant="h3" component="h2">
                {t('status.players joining')}
              </Typography>
              {view.me?.active && (
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <CheckCircleOutline fontSize="small" />
                  <Typography>{t('players.joined')}</Typography>
                </Stack>
              )}
              {user && canJoin(match, user.id) && !hasRoomForPlayer(match) && (
                <Typography sx={{ opacity: 0.85 }}>
                  {t('players.full', { max: MAX_PLAYERS })}
                </Typography>
              )}
              {user && canJoin(match, user.id) && hasRoomForPlayer(match) && (
                <Button
                  variant="contained"
                  color="secondary"
                  size="large"
                  loading={pending}
                  onClick={() =>
                    run(() => joinMatch(match, user), {
                      error: t('players.joinError'),
                    })
                  }
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {t('players.join')}
                </Button>
              )}
              {user === null && (
                <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                  <Typography sx={{ opacity: 0.85 }}>{t('players.signInToJoin')}</Typography>
                  <Button variant="contained" color="secondary" onClick={() => signIn()}>
                    {t('auth.signIn')}
                  </Button>
                </Stack>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <PlayersSection view={view} />

      {view.canManage ? (
        <Stack spacing={1} sx={{ alignItems: { xs: 'stretch', sm: 'flex-end' } }}>
          <Button
            variant="contained"
            size="large"
            disabled={missing > 0}
            loading={pending}
            onClick={start}
          >
            {t('players.start')}
          </Button>
          {missing > 0 && (
            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', textAlign: { sm: 'right' } }}
            >
              {tp('players.startHint', missing)}
            </Typography>
          )}
        </Stack>
      ) : (
        <Alert severity="info" variant="outlined">
          {t('players.waitingOwner')}
        </Alert>
      )}
    </Stack>
  );
}
