import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlineOutlined';
import Alert from '@mui/material/Alert';
import AvatarGroup from '@mui/material/AvatarGroup';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { useEnsureMatchCode } from '~/data/hooks';
import { joinMatch, startMatch } from '~/data/matches';
import { canJoin } from '~/domain/permissions';
import { activePlayers, hasRoomForPlayer } from '~/domain/players';
import { MAX_PLAYERS, MIN_PLAYERS } from '~/domain/settings';

import { CardFan } from '../../../cards/CardFan';
import { PlayerAvatar } from '../../../components/PlayerAvatar';
import { useAction } from '../../../components/useAction';
import { t, tp } from '../../../i18n/t';
import { EnterButton } from '../../../keyboard/EnterButton';
import { useSignIn } from '../../../layout/AccountMenu';
import { MatchCode } from '../MatchCode';
import { MatchQrCode } from '../MatchQrCode';
import { PlayersSection } from '../PlayersSection';
import { type MatchView } from '../types';

export function JoiningPanel({ view }: { view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const signIn = useSignIn();
  const { match, user } = view;
  const players = activePlayers(match.players);

  useEnsureMatchCode(match, view.isOwner);

  const missing = Math.max(0, MIN_PLAYERS - players.length);

  const start = (): void => {
    run(() => startMatch(match.id));
  };

  // Phones stack the welcome card, the players and the start button. Wide
  // screens put the players in a column of their own, beside the card and the
  // start button, so the list uses the width instead of stretching across it.
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        gridTemplateRows: { md: 'auto 1fr' },
        gridTemplateAreas: {
          xs: '"welcome" "players" "start"',
          md: '"welcome players" "start players"',
        },
        alignItems: 'start',
      }}
    >
      <Card
        sx={{
          gridArea: 'welcome',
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
            useFlexGap
            sx={{
              // The QR code makes the owner's card tall: the avatars stay by the title.
              alignItems: { sm: view.isOwner ? 'flex-start' : 'center' },
              // The card is narrow where the columns begin. Beside many avatars the QR
              // code would be cut there, so it goes below them.
              flexWrap: { sm: 'wrap' },
            }}
          >
            {players.length === 0 ? (
              <CardFan
                cards={[{ faceDown: true }]}
                cardWidth={44}
                dealt
                sx={{ mx: { xs: 'auto', sm: 0 }, flexShrink: 0 }}
              />
            ) : (
              <AvatarGroup
                aria-hidden
                max={6}
                slotProps={{
                  surplus: {
                    sx: {
                      width: 44,
                      height: 44,
                      fontSize: '1rem',
                      fontWeight: 700,
                      bgcolor: 'felt.dark',
                      color: 'felt.contrastText',
                    },
                  },
                }}
                sx={{
                  'alignSelf': { xs: 'center', sm: 'auto' },
                  'flexShrink': 0,
                  '& .MuiAvatar-root': { borderColor: 'felt.main' },
                }}
              >
                {players.map((player) => (
                  <PlayerAvatar key={player.id} person={player} size={44} />
                ))}
              </AvatarGroup>
            )}
            <Stack spacing={1.5} sx={{ flex: 1 }}>
              <Typography variant="h3" component="h2">
                {t('status.players joining')}
              </Typography>
              {match.code && <MatchCode code={match.code} />}
              {view.isOwner && <MatchQrCode matchId={match.id} />}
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

      <Box sx={{ gridArea: 'players' }}>
        <PlayersSection view={view} />
      </Box>

      {view.canManage ? (
        <Stack
          spacing={1}
          sx={{ gridArea: 'start', alignItems: { xs: 'stretch', sm: 'flex-end' } }}
        >
          <EnterButton
            variant="contained"
            size="large"
            disabled={missing > 0}
            loading={pending}
            onClick={start}
          >
            {t('players.start')}
          </EnterButton>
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
        <Alert severity="info" variant="outlined" sx={{ gridArea: 'start' }}>
          {t('players.waitingOwner')}
        </Alert>
      )}
    </Box>
  );
}
