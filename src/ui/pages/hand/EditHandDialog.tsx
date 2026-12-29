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
import { type FormEvent, type ReactNode, useId, useState } from 'react';

import { correctEntries, entryEdits } from '~/data/matches';
import { allBidsPlaced } from '~/domain/bidding';
import { scoringProblem, tricksWonSum } from '~/domain/reporting';
import { type Hand, type HandEntry, type Match } from '~/domain/types';

import { NumberField, type NumberFieldProps } from '../../components/NumberField';
import { PlayerBadge } from '../../components/PlayerBadge';
import { useAction } from '../../components/useAction';
import { t } from '../../i18n/t';
import { ignoreHeldEnter } from '../../keyboard/ignoreHeldEnter';
import { useKeyboard } from '../../keyboard/KeyboardProvider';

/**
 * A bid or a result to correct: typed where there is a keyboard, so Tab and
 * digits go through the whole hand, and picked from a list elsewhere.
 */
function EntryField({
  typed,
  ...field
}: {
  typed: boolean;
} & NumberFieldProps): ReactNode {
  const { label, max, onChange, value } = field;

  if (typed) {
    return <NumberField {...field} />;
  }

  return (
    <TextField
      select
      size="small"
      label={label}
      value={value ?? ''}
      onChange={(event) => onChange(Number(event.target.value))}
      sx={{ width: 110 }}
    >
      {Array.from({ length: max + 1 }, (_, option) => (
        <MenuItem key={option} value={option}>
          {option}
        </MenuItem>
      ))}
    </TextField>
  );
}

/**
 * Corrects the bids and results of a closed hand, for the owner.
 */
export function EditHandDialog({
  match,
  hand,
  onClose,
  closer,
}: {
  /**
   * Closes this opening of the dialog, once a save started now succeeds.
   */
  closer: () => () => void;
  hand: Hand;
  match: Match;
  onClose: () => void;
}): ReactNode {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const { pending, run } = useAction();
  const [entries, setEntries] = useState<Record<string, HandEntry>>(hand.entries);
  const { available } = useKeyboard();
  // Kept while the dialog is open, so the fields don't change under the owner.
  const [typed] = useState(available);
  const formId = useId();
  const draft = { ...hand, entries };
  // A closed hand counts on the scoreboard, so it must stay complete and add
  // up. Saying so here keeps the draft, which a refused save would not explain.
  const problem = !allBidsPlaced(draft) ? 'missingResults' : scoringProblem(draft);

  const set = (playerId: string, field: keyof HandEntry, value: null | number): void => {
    setEntries((current) => ({
      ...current,
      [playerId]: {
        ...(current[playerId] ?? { bid: null, tricksWon: null }),
        [field]: value,
      },
    }));
  };

  const save = (event: FormEvent): void => {
    event.preventDefault();

    if (problem || pending) {
      return;
    }

    const closeThis = closer();

    run(() => correctEntries(match.id, hand.id, entryEdits(hand.entries, entries)), {
      error: t('history.saveError'),
    }).then((ok) => ok && closeThis());
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle>{t('history.editTitle', { number: hand.index + 1 })}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>{t('history.editHint')}</DialogContentText>
        <Stack
          component="form"
          id={formId}
          noValidate
          onKeyDown={ignoreHeldEnter}
          onSubmit={save}
          spacing={2}
        >
          {hand.players.map((playerId, index) => {
            const player = match.players.find(({ id }) => id === playerId);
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
                  <EntryField
                    autoFocus={index === 0}
                    label={t('history.bid')}
                    max={hand.cardsPerHand}
                    typed={typed}
                    value={entry?.bid ?? null}
                    onChange={(value) => set(playerId, 'bid', value)}
                  />
                  <EntryField
                    label={t('history.tricksWon')}
                    max={hand.cardsPerHand}
                    typed={typed}
                    value={entry?.tricksWon ?? null}
                    onChange={(value) => set(playerId, 'tricksWon', value)}
                  />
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
          type="submit"
          form={formId}
          variant="contained"
          loading={pending}
          disabled={problem !== null}
        >
          {t('common.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
