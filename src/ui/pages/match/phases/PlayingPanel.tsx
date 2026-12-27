import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { startScoring } from '~/data/matches';
import { biddingOrder, bidSum } from '~/domain/bidding';
import { type Hand, type MatchPlayer } from '~/domain/types';

import { PlayingCard } from '../../../cards/PlayingCard';
import { PlayerAvatar } from '../../../components/PlayerAvatar';
import { useAction } from '../../../components/useAction';
import { t, tp } from '../../../i18n/t';
import { EnterButton } from '../../../keyboard/EnterButton';
import { type MatchView } from '../types';
import { HandHeader } from './HandHeader';
import { OwnerHandMenu } from './OwnerHandMenu';

/**
 * Cards are being played at the table; the app shows the bids.
 */
export function PlayingPanel({ view, hand }: { hand: Hand; view: MatchView }): ReactNode {
  const { pending, run } = useAction();
  const players = biddingOrder(hand)
    .map((playerId) => view.playerById(playerId))
    .filter((player): player is MatchPlayer => !!player);

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <HandHeader view={view} hand={hand} title={t('playing.title')} />
          <Typography sx={{ color: 'text.secondary' }}>{t('playing.body')}</Typography>
          <Box
            role="list"
            aria-label={t('bidding.title')}
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
              gap: 2,
              p: 2,
              borderRadius: 4,
              bgcolor: 'felt.main',
              color: 'felt.contrastText',
              boxShadow: 'inset 0 0 40px rgb(0 0 0 / 0.3)',
            }}
          >
            {players.map((player) => {
              const bid = hand.entries[player.id]?.bid ?? 0;

              return (
                <Stack
                  key={player.id}
                  role="listitem"
                  spacing={0.75}
                  sx={{ alignItems: 'center', textAlign: 'center' }}
                >
                  <PlayingCard
                    width={56}
                    value={bid}
                    suit="yellow"
                    label={t('bidding.bidOf', { name: player.name, bid })}
                  />
                  <Stack
                    direction="row"
                    spacing={0.75}
                    sx={{ alignItems: 'center', maxWidth: '100%' }}
                  >
                    <PlayerAvatar person={player} size={24} />
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {player.name}
                    </Typography>
                  </Stack>
                </Stack>
              );
            })}
          </Box>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {tp('playing.summary', hand.cardsPerHand, { sum: bidSum(hand) })}
          </Typography>
          {view.canManage && (
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <OwnerHandMenu view={view} hand={hand} />
              <EnterButton
                variant="contained"
                size="large"
                loading={pending}
                onClick={() => run(() => startScoring(view.match.id, hand.id))}
                sx={{ flex: { xs: 1, sm: 'none' } }}
              >
                {t('playing.collect')}
              </EnterButton>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
