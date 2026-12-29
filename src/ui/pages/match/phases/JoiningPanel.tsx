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

import { useMatchCode } from '~/data/hooks';
import { startMatch } from '~/data/matches';
import { canJoin, canSeeMatchCode } from '~/domain/permissions';
import { activePlayers, hasRoomForPlayer } from '~/domain/players';
import { MAX_PLAYERS, MIN_PLAYERS } from '~/domain/settings';

import { CardFan } from '../../../cards/CardFan';
import { CARD_RATIO } from '../../../cards/PlayingCard';
import { PlayerAvatar } from '../../../components/PlayerAvatar';
import { useAction } from '../../../components/useAction';
import { t, tp } from '../../../i18n/t';
import { EnterButton } from '../../../keyboard/EnterButton';
import { useSignIn } from '../../../layout/AccountMenu';
import { JoinButton } from '../JoinButton';
import { MatchCode } from '../MatchCode';
import { MatchQrCode } from '../MatchQrCode';
import { PlayersSection } from '../PlayersSection';
import { type MatchView } from '../types';

/**
 * From how wide the page is, in pixels, two columns fit. It is the page that
 * counts and not the screen, since the side panel can leave little room on a
 * wide one.
 */
const TWO_COLUMNS = '@720';

const AVATAR_SIZE = 44;
// Each avatar has a border of 2px around it.
const AVATARS_HEIGHT = AVATAR_SIZE + 4;

export function JoiningPanel({ view }: { view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const signIn = useSignIn();
  const { match, user } = view;
  const players = activePlayers(match.players);

  const code = useMatchCode(match.id, {
    canSee: canSeeMatchCode(match, user?.id),
    isOwner: view.isOwner,
  });
  const missing = Math.max(0, MIN_PLAYERS - players.length);

  const start = (): void => {
    run(() => startMatch(match.id));
  };

  // The welcome card, the players and the start button are stacked. A wide page
  // puts the players in a column of their own, beside the card and the start
  // button, so the list uses the width instead of stretching across it.
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', [TWO_COLUMNS]: 'repeat(2, minmax(0, 1fr))' },
        gridTemplateRows: { [TWO_COLUMNS]: 'auto 1fr' },
        gridTemplateAreas: {
          xs: '"welcome" "players" "start"',
          [TWO_COLUMNS]: '"welcome players" "start players"',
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
            spacing={1.5}
            sx={{ alignItems: 'center', textAlign: 'center', containerType: 'inline-size' }}
          >
            {/* The title comes first and the avatars grow away from it, so nothing in
                the card moves as players arrive. They share a row only when the card
                fits the title beside the most avatars shown, whatever their number. */}
            <Stack
              spacing={2}
              useFlexGap
              sx={{
                'alignItems': 'center',
                'alignSelf': 'stretch',
                '@container (min-width: 500px)': {
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                },
              }}
            >
              <Typography variant="h3" component="h2">
                {t('status.players joining')}
              </Typography>
              {/* As tall as the avatars, so the first one to take the card's place moves
                  nothing either. The card is a little taller and overflows evenly. */}
              <Stack
                direction="row"
                sx={{ flexShrink: 0, alignItems: 'center', height: AVATARS_HEIGHT }}
              >
                {players.length === 0 ? (
                  <CardFan
                    cards={[{ faceDown: true }]}
                    cardWidth={AVATAR_SIZE}
                    dealt
                    sx={{ flexShrink: 0, height: AVATAR_SIZE / CARD_RATIO }}
                  />
                ) : (
                  <AvatarGroup
                    aria-hidden
                    max={6}
                    slotProps={{
                      surplus: {
                        sx: {
                          width: AVATAR_SIZE,
                          height: AVATAR_SIZE,
                          fontSize: '1rem',
                          fontWeight: 700,
                          bgcolor: 'felt.dark',
                          color: 'felt.contrastText',
                        },
                      },
                    }}
                    sx={{ '& .MuiAvatar-root': { borderColor: 'felt.main' } }}
                  >
                    {players.map((player) => (
                      <PlayerAvatar key={player.id} person={player} size={AVATAR_SIZE} />
                    ))}
                  </AvatarGroup>
                )}
              </Stack>
            </Stack>
            {view.me?.active && (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <CheckCircleOutline fontSize="small" />
                <Typography>{t('players.joined')}</Typography>
              </Stack>
            )}
            {code && <MatchQrCode code={code} matchId={match.id} />}
            {code && <MatchCode code={code} />}
            {user && canJoin(match, user.id) && !hasRoomForPlayer(match) && (
              <Typography sx={{ opacity: 0.85 }}>
                {t('players.full', { max: MAX_PLAYERS })}
              </Typography>
            )}
            {user && canJoin(match, user.id) && hasRoomForPlayer(match) && (
              <JoinButton code={code} match={match} returning={view.me !== null} user={user} />
            )}
            {user === null && (
              <Stack spacing={1} sx={{ alignItems: 'center' }}>
                <Typography sx={{ opacity: 0.85 }}>{t('players.signInToJoin')}</Typography>
                <Button variant="contained" color="secondary" onClick={() => signIn()}>
                  {t('auth.signIn')}
                </Button>
              </Stack>
            )}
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
