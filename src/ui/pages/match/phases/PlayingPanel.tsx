import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { setStatus } from '~/data/matches';
import { biddingOrder, bidSum } from '~/domain/bidding';
import { type Hand, type MatchPlayer, MatchStatus } from '~/domain/types';

import { PlayingCard } from '../../../cards/PlayingCard';
import { useAction } from '../../../components/useAction';
import { t, tp } from '../../../i18n/t';
import { suitForSeat } from '../../../theme/theme';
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
          <HandHeader hand={hand} title={t('playing.title')} />
          <Typography sx={{ color: 'text.secondary' }}>{t('playing.body')}</Typography>
          <Box
            role="list"
            aria-label={t('bidding.title')}
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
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
                    suit={suitForSeat(player.seat)}
                    label={t('bidding.bidOf', { name: player.name, bid })}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {player.name}
                  </Typography>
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
              <Button
                variant="contained"
                size="large"
                loading={pending}
                onClick={() => run(() => setStatus(view.match.id, MatchStatus.SCORING))}
                sx={{ flex: { xs: 1, sm: 'none' } }}
              >
                {t('playing.collect')}
              </Button>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
