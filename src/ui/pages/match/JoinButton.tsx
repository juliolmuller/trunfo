import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { type FormEvent, type ReactNode, useRef, useState } from 'react';

import { joinMatch, PublicMatchCodeError, WrongMatchCodeError } from '~/data/matches';
import { isMatchCode, MATCH_CODE_LENGTH, normalizeMatchCode } from '~/domain/matchCode';
import { type Match, type User } from '~/domain/types';

import { useAction } from '../../components/useAction';
import { t } from '../../i18n/t';
import { forgetMatchPass, matchPass } from './matchPass';

export interface JoinButtonProps {
  /**
   * The code of the match, for someone who already sees it.
   */
  code: null | string;
  match: Match;
  /**
   * Whether the user has a player record to come back with, which needs no
   * code.
   */
  returning: boolean;
  user: User;
}

/**
 * Joins the match. Someone who came by the QR code, or typed the code on the
 * home page, joins at once; anyone else is asked for the code
 * (docs/decisions.md#d41-joining-a-match-takes-its-code).
 */
export function JoinButton({ code, match, returning, user }: JoinButtonProps): ReactNode {
  const { pending, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<null | string>(null);

  // Whether the user closed the dialog since they last tried to join: a refused
  // code doesn't open it again then.
  const dismissedRef = useRef(false);

  const ask = (reason: null | string): void => {
    setProblem(reason);
    setAsking(true);
  };

  const dismiss = (): void => {
    dismissedRef.current = true;
    setAsking(false);
  };

  const join = (given: null | string): void => {
    dismissedRef.current = false;
    run(
      async () => {
        try {
          await joinMatch(match, user, given);
        } catch (error) {
          if (!(error instanceof WrongMatchCodeError)) {
            throw error;
          }

          forgetMatchPass(match.id);

          if (!dismissedRef.current) {
            ask(t('players.code.wrong'));
          }
        }
      },
      {
        error: (error) =>
          t(error instanceof PublicMatchCodeError ? 'players.code.outdated' : 'players.joinError'),
      },
    );
  };

  const start = (): void => {
    const known = code ?? matchPass(match.id);

    if (returning || known !== null) {
      join(known);
    } else {
      setValue('');
      ask(null);
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();

    // Enter submits the form even while its button is loading.
    if (pending) {
      return;
    }

    if (isMatchCode(value)) {
      join(value);
    } else {
      setProblem(t('home.code.invalid', { length: MATCH_CODE_LENGTH }));
    }
  };

  return (
    <>
      <Button
        variant="contained"
        color="secondary"
        size="large"
        loading={pending}
        onClick={start}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('players.join')}
      </Button>
      <Dialog open={asking} onClose={dismiss} fullWidth maxWidth="xs">
        <form onSubmit={submit} noValidate>
          <DialogTitle>{t('players.code.title')}</DialogTitle>
          <DialogContent>
            <DialogContentText>{t('players.code.body')}</DialogContentText>
            <TextField
              autoFocus
              fullWidth
              margin="normal"
              label={t('match.code')}
              placeholder={t('home.code.placeholder')}
              value={value}
              onChange={(event) => {
                setValue(normalizeMatchCode(event.target.value));
                setProblem(null);
              }}
              error={problem !== null}
              helperText={problem ?? ' '}
              slotProps={{
                formHelperText: { role: 'status' },
                htmlInput: { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false },
                input: { autoComplete: 'off', readOnly: pending },
              }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={dismiss}>{t('common.cancel')}</Button>
            <Button type="submit" variant="contained" loading={pending}>
              {t('players.join')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
