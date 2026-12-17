import EditOutlined from '@mui/icons-material/EditOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { useTheme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { type ReactNode, useMemo, useState } from 'react';

import { correctEntries, entryEdits } from '~/data/matches';
import { allBidsPlaced } from '~/domain/bidding';
import { scoringProblem, tricksWonSum } from '~/domain/reporting';
import { closedHands } from '~/domain/scoreboard';
import { entryScore } from '~/domain/scoring';
import { type Hand, type HandEntry } from '~/domain/types';

import { EmptyState } from '../../components/EmptyState';
import { PlayerBadge } from '../../components/PlayerBadge';
import { ScoreValue } from '../../components/ScoreValue';
import { useAction } from '../../components/useAction';
import { useDialog } from '../../components/useDialog';
import { t, tp } from '../../i18n/t';
import { type MatchView } from './types';

function EditHandDialog({
  view,
  hand,
  onClose,
  closer,
}: {
  /**
   * Closes this opening of the dialog, once a save started now succeeds.
   */
  closer: () => () => void;
  hand: Hand;
  onClose: () => void;
  view: MatchView;
}): ReactNode {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, run } = useAction();
  const [entries, setEntries] = useState<Record<string, HandEntry>>(hand.entries);
  const options = Array.from({ length: hand.cardsPerHand + 1 }, (_, value) => value);
  const draft = { ...hand, entries };
  // A closed hand counts on the scoreboard, so it must stay complete and add
  // up. Saying so here keeps the draft, which a refused save would not explain.
  const problem = !allBidsPlaced(draft) ? 'missingResults' : scoringProblem(draft);

  const set = (playerId: string, field: keyof HandEntry, value: string): void => {
    setEntries((current) => ({
      ...current,
      [playerId]: {
        ...(current[playerId] ?? { bid: null, tricksWon: null }),
        [field]: value === '' ? null : Number(value),
      },
    }));
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{t('history.editTitle', { number: hand.index + 1 })}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{t('history.editHint')}</DialogContentText>
        <Stack spacing={2}>
          {hand.players.map((playerId) => {
            const player = view.playerById(playerId);
            const entry = entries[playerId];

            return player ? (
              <Stack
                key={playerId}
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ alignItems: { sm: 'center' } }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <PlayerBadge player={player} size="small" />
                </Box>
                <Stack direction="row" spacing={1}>
                  <TextField
                    select
                    size="small"
                    label={t('history.bid')}
                    value={entry?.bid ?? ''}
                    onChange={(event) => set(playerId, 'bid', event.target.value)}
                    sx={{ width: 110 }}
                  >
                    {options.map((value) => (
                      <MenuItem key={value} value={value}>
                        {value}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    select
                    size="small"
                    label={t('history.tricksWon')}
                    value={entry?.tricksWon ?? ''}
                    onChange={(event) => set(playerId, 'tricksWon', event.target.value)}
                    sx={{ width: 110 }}
                  >
                    {options.map((value) => (
                      <MenuItem key={value} value={value}>
                        {value}
                      </MenuItem>
                    ))}
                  </TextField>
                </Stack>
              </Stack>
            ) : null;
          })}
        </Stack>
        {problem && (
          <Typography role="alert" color="error" variant="body2" sx={{ mt: 2 }}>
            {problem === 'sumMismatch'
              ? t('history.sumMismatch', { sum: tricksWonSum(draft), tricks: hand.cardsPerHand })
              : t('history.missingValues')}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          loading={pending}
          disabled={problem !== null}
          onClick={() => {
            const closeThis = closer();

            run(() => correctEntries(view.match.id, hand.id, entryEdits(hand.entries, entries)), {
              error: t('history.saveError'),
            }).then((ok) => ok && closeThis());
          }}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function HandDetails({ view, hand }: { hand: Hand; view: MatchView }): ReactNode {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 320 }}>
        <thead>
          <Box
            component="tr"
            sx={{
              '& th': {
                typography: 'caption',
                color: 'text.secondary',
                fontWeight: 600,
                textAlign: 'right',
                pb: 1,
              },
            }}
          >
            <Box
              component="th"
              scope="col"
              sx={{
                textAlign: 'left !important',
                position: 'sticky',
                left: 0,
                bgcolor: 'background.paper',
              }}
            >
              {t('scoreboard.player')}
            </Box>
            <Box component="th" scope="col">
              {t('history.bid')}
            </Box>
            <Box component="th" scope="col">
              {t('history.tricksWon')}
            </Box>
            <Box component="th" scope="col">
              {t('history.score')}
            </Box>
          </Box>
        </thead>
        <tbody>
          {hand.players.map((playerId) => {
            const player = view.playerById(playerId);
            const entry = hand.entries[playerId];
            const score = entryScore(entry, view.match.settings);

            return player ? (
              <Box
                component="tr"
                key={playerId}
                sx={{
                  'borderTop': 1,
                  'borderColor': 'divider',
                  '& td': {
                    py: 0.75,
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                    pl: 2,
                  },
                }}
              >
                <Box
                  component="td"
                  sx={{
                    textAlign: 'left !important',
                    position: 'sticky',
                    left: 0,
                    bgcolor: 'background.paper',
                    pl: '0 !important',
                  }}
                >
                  <PlayerBadge player={player} size="small" />
                </Box>
                <td>{entry?.bid ?? '–'}</td>
                <td>{entry?.tricksWon ?? '–'}</td>
                <td>{score === null ? '–' : <ScoreValue value={score} />}</td>
              </Box>
            ) : null;
          })}
        </tbody>
      </Box>
    </Box>
  );
}

/**
 * Every closed hand, newest first. The owner can correct any of them while the
 * match is open.
 */
export function HistoryPanel({ view }: { view: MatchView }): ReactNode {
  const hands = useMemo(() => closedHands(view.hands).reverse(), [view.hands]);
  const dialogs = useDialog<'edit'>();
  // The hand as it was when the dialog opened: corrections are checked against
  // it, so one saved meanwhile elsewhere is refused instead of overwritten.
  const [editing, setEditing] = useState<Hand | null>(null);

  return (
    <Stack spacing={2}>
      <Typography variant="h3" component="h2">
        {t('history.title')}
      </Typography>
      {hands.length === 0 ? (
        <EmptyState title={t('history.empty')} />
      ) : (
        <Box>
          {hands.map((hand) => (
            <Accordion
              key={hand.id}
              disableGutters
              variant="outlined"
              sx={{ '&:not(:last-of-type)': { borderBottom: 0 } }}
            >
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography sx={{ fontWeight: 600 }}>
                  {t('match.handLabel', { number: hand.index + 1 })}{' '}
                  <Typography component="span" sx={{ color: 'text.secondary' }}>
                    · {tp('match.cardsPerHand', hand.cardsPerHand)}
                  </Typography>
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <HandDetails view={view} hand={hand} />
                {view.canManage && (
                  <Button
                    startIcon={<EditOutlined />}
                    onClick={() => {
                      setEditing(hand);
                      dialogs.open('edit');
                    }}
                    sx={{ mt: 1 }}
                  >
                    {t('history.edit')}
                  </Button>
                )}
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      )}
      {dialogs.dialog === 'edit' && editing && (
        <EditHandDialog
          view={view}
          hand={editing}
          onClose={dialogs.close}
          closer={dialogs.closer}
        />
      )}
    </Stack>
  );
}
