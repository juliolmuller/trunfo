import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type ReactNode, useState } from 'react';

import { SeatMoveInProgressError, startHand } from '~/data/matches';
import { activePlayers, nextLeadPlayer } from '~/domain/players';
import { maxCardsPerHand, MIN_PLAYERS, suggestCardsPerHand } from '~/domain/settings';
import { type DeckColor } from '~/domain/types';

import { CardFan } from '../../../cards/CardFan';
import { PlayingCard } from '../../../cards/PlayingCard';
import { LiveAnnouncer } from '../../../components/LiveAnnouncer';
import { TrumpColorPicker } from '../../../components/TrumpColorPicker';
import { useAction } from '../../../components/useAction';
import { t, tp } from '../../../i18n/t';
import { EnterButton } from '../../../keyboard/EnterButton';
import { useEnterHint } from '../../../keyboard/KeyCap';
import { NumberKeysHint, TypedNumber } from '../../../keyboard/NumberKeysHint';
import { useNumberKeys } from '../../../keyboard/useNumberKeys';
import { useTableOrder } from '../TableOrder';
import { type MatchView } from '../types';

function useNextHand(view: MatchView): {
  cardsPerHand: number;
  index: number;
  leadPlayer: null | string;
  max: number;
  playerCount: number;
} {
  const players = activePlayers(view.match.players);
  const index = view.match.handsPlayed;
  const max = maxCardsPerHand(players.length);

  return {
    index,
    max,
    playerCount: players.length,
    // The hands come in index order; only closed ones count for the suggestion.
    cardsPerHand: suggestCardsPerHand(
      view.hands.filter((hand) => hand.closedAt !== null).map((hand) => hand.cardsPerHand),
      max,
    ),
    leadPlayer: nextLeadPlayer(view.match.players, view.hands.at(-1) ?? null),
  };
}

function DealDialog({ view, onClose }: { onClose: () => void; view: MatchView }): ReactNode {
  const next = useNextHand(view);
  const players = activePlayers(view.match.players);
  const { pending, run } = useAction();
  const { reordering } = useTableOrder();
  const [pickedCards, setPickedCards] = useState(next.cardsPerHand);
  const [trumpColor, setTrumpColor] = useState<DeckColor | null>(null);
  const [pickedLead, setPickedLead] = useState(next.leadPlayer ?? '');
  // The table can change while the dialog is open: the picks are kept within
  // what the current players allow, so the deal sent always fits them.
  const cards = Math.max(1, Math.min(pickedCards, next.max));
  const lead = players.some((player) => player.id === pickedLead)
    ? pickedLead
    : (next.leadPlayer ?? '');
  const valid = players.length >= MIN_PLAYERS && next.max >= 1 && lead !== '' && !reordering;

  const deal = (): void => {
    if (!valid || pending) {
      return;
    }

    run(
      () =>
        startHand(view.match.id, {
          index: next.index,
          cardsPerHand: cards,
          leadPlayer: lead,
          players: players.map((player) => player.id),
          trumpColor,
        }),
      {
        error: (error) =>
          error instanceof SeatMoveInProgressError
            ? t('players.tableMoving')
            : t('match.actionError'),
      },
    ).then((ok) => ok && onClose());
  };

  const keys = useNumberKeys({
    onChange: (value) => value !== null && setPickedCards(value),
    onConfirm: deal,
    range: { max: next.max, min: 1 },
    saving: pending,
    value: cards,
  });
  const ready = valid && keys.canConfirm;
  const enterHint = useEnterHint(ready);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('deal.title', { number: next.index + 1 })}</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ pt: 1 }}>
          <Stack
            ref={keys.groupRef}
            role="group"
            aria-labelledby="cards-per-hand"
            tabIndex={-1}
            onKeyDown={keys.onKeyDown}
            spacing={1}
            sx={{ outline: 'none' }}
          >
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography id="cards-per-hand" sx={{ fontWeight: 600 }}>
                {t('deal.cardsPerHand')}
              </Typography>
              <TypedNumber keys={keys} />
            </Stack>
            <Stack
              direction="row"
              spacing={2}
              sx={{ alignItems: 'center', justifyContent: 'center' }}
            >
              <IconButton
                aria-label={t('deal.decrease')}
                disabled={cards <= 1}
                onClick={() => keys.pick(cards - 1)}
                sx={{ border: 1, borderColor: 'divider' }}
              >
                <Remove />
              </IconButton>
              <PlayingCard
                width={72}
                value={cards}
                suit="green"
                label={tp('match.cardsPerHand', cards)}
              />
              <IconButton
                aria-label={t('deal.increase')}
                disabled={cards >= next.max}
                onClick={() => keys.pick(cards + 1)}
                sx={{ border: 1, borderColor: 'divider' }}
              >
                <Add />
              </IconButton>
            </Stack>
            <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
              {t('deal.cardsPerHandHint', { players: next.playerCount, max: next.max })}
            </Typography>
            <Box sx={{ textAlign: 'center' }}>
              <NumberKeysHint keys={keys} />
            </Box>
            <LiveAnnouncer message={tp('match.cardsPerHand', cards)} />
          </Stack>
          <TextField
            select
            label={t('deal.leadPlayer')}
            value={lead}
            onChange={(event) => setPickedLead(event.target.value)}
          >
            {players.map((player) => (
              <MenuItem key={player.id} value={player.id}>
                {player.name}
              </MenuItem>
            ))}
          </TextField>
          <Stack spacing={1}>
            <Typography id="deal-trump-color" sx={{ fontWeight: 600 }}>
              {t('deal.trumpColor')}
            </Typography>
            <TrumpColorPicker
              labelledBy="deal-trump-color"
              value={trumpColor}
              onChange={setTrumpColor}
            />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={pending}
          disabled={!ready}
          onClick={deal}
          {...enterHint}
        >
          {t('deal.submit')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Between hands: the owner deals the next one; everyone else waits.
 */
export function AwaitingPanel({ view }: { view: MatchView }): ReactNode {
  const [dealing, setDealing] = useState(false);
  const { reordering } = useTableOrder();
  const next = useNextHand(view);
  const lead = next.leadPlayer ? view.playerById(next.leadPlayer) : undefined;
  const enoughPlayers = next.playerCount >= MIN_PLAYERS;

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Stack spacing={2.5} sx={{ alignItems: 'center', textAlign: 'center' }}>
          <CardFan
            cards={Array.from({ length: Math.min(next.cardsPerHand, 8) }, () => ({
              faceDown: true,
            }))}
            cardWidth={48}
            spread={8}
            floating
          />
          <Stack spacing={0.5}>
            <Typography variant="overline" sx={{ color: 'secondary.main' }}>
              {t('match.handLabel', { number: next.index + 1 })}
            </Typography>
            <Typography variant="h3" component="h2">
              {next.index === 0 ? t('awaiting.firstTitle') : t('awaiting.title')}
            </Typography>
            <Typography sx={{ color: 'text.secondary' }}>
              {t('awaiting.summary', {
                cards: tp('match.cardsPerHand', next.cardsPerHand),
                lead: lead?.name ?? '—',
              })}
            </Typography>
          </Stack>
          {view.canManage ? (
            <>
              <EnterButton
                variant="contained"
                size="large"
                onClick={() => setDealing(true)}
                disabled={!enoughPlayers || reordering}
              >
                {t('awaiting.deal')}
              </EnterButton>
              {!enoughPlayers && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {t('deal.notEnoughPlayers', { min: MIN_PLAYERS })}
                </Typography>
              )}
            </>
          ) : (
            <Typography sx={{ color: 'text.secondary' }}>{t('awaiting.waitingOwner')}</Typography>
          )}
        </Stack>
      </CardContent>
      {dealing && <DealDialog view={view} onClose={() => setDealing(false)} />}
    </Card>
  );
}
