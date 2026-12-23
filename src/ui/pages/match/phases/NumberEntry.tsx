import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { type ReactNode, useEffect, useState } from 'react';

import { useFeedback } from '../../../components/Feedback';
import { NumberPicker } from '../../../components/NumberPicker';
import { useEnterHint } from '../../../keyboard/KeyCap';
import {
  EMPTY_DRAFT,
  type NumberDraft,
  type NumberRange,
  typeDigit,
} from '../../../keyboard/numberDraft';
import { NumberKeysHint, TypedNumber } from '../../../keyboard/NumberKeysHint';
import { useNumberKeys } from '../../../keyboard/useNumberKeys';
import { type Suit } from '../../../theme/theme';
import { type EntryHandover, type HeldDigit } from './entryHandover';

export interface NumberEntryProps {
  allowed?: readonly number[];
  color?: 'primary' | 'secondary';
  handover: EntryHandover;
  /**
   * The question, shown above the cards.
   */
  heading: ReactNode;
  /**
   * What the rules say about this number, shown below the cards.
   */
  hint?: ReactNode;
  initial?: null | number;
  /**
   * Accessible name of the cards.
   */
  label: string;
  max: number;
  /**
   * The player whose number comes after this one, if any.
   */
  nextId: null | string;
  /**
   * Saves the number and returns whether it worked.
   */
  onSubmit: (value: number) => Promise<boolean>;
  playerId: string;
  /**
   * The number registered for a player, if any.
   */
  registeredFor: (playerId: string) => null | number;
  submitLabel: string;
  suit: Suit;
}

/**
 * Where the entry starts: with the digits typed for it before it was shown.
 */
function start(
  held: readonly HeldDigit[],
  initial: null | number,
  range: NumberRange,
): { draft: NumberDraft; value: null | number } {
  return held.reduce<{ draft: NumberDraft; value: null | number }>(
    (current, { at, digit }) => {
      const step = typeDigit(current.draft, digit, at, range);

      return { draft: step.draft, value: step.value === undefined ? current.value : step.value };
    },
    { draft: EMPTY_DRAFT, value: initial },
  );
}

/**
 * One player's bid or tricks won: picked on the cards or typed, then confirmed.
 */
export function NumberEntry({
  allowed,
  color = 'primary',
  handover,
  heading,
  hint,
  initial = null,
  label,
  max,
  nextId,
  onSubmit,
  playerId,
  registeredFor,
  submitLabel,
  suit,
}: NumberEntryProps): ReactNode {
  const { notify } = useFeedback();
  const range = { allowed, max, min: 0 };
  const [started] = useState(() =>
    start(handover.heldFor(playerId, registeredFor), initial, range),
  );
  const [value, setValue] = useState(started.value);
  // Stays on once saved, until the match shows the number and the entry leaves,
  // so it can't be sent twice.
  const [saving, setSaving] = useState(false);

  const submit = (): void => {
    if (value === null || saving) {
      return;
    }

    setSaving(true);

    const sent = handover.send(playerId, nextId, value);

    onSubmit(value).then((ok) => {
      if (!ok) {
        handover.fail(sent);
        setSaving(false);
      }
    });
  };

  const keys = useNumberKeys({
    initialDraft: started.draft,
    onChange: setValue,
    onConfirm: submit,
    onHold: (digit) => handover.hold(digit, Date.now()),
    range,
    saving,
    shouldDrop: () => {
      const { dropped, message } = handover.drop(Date.now());

      if (message) {
        notify(message);
      }

      return dropped;
    },
    value,
  });
  const drafting = keys.draft.typed !== '' || value !== initial;
  const enterHint = useEnterHint(keys.canConfirm);

  useEffect(() => {
    handover.setDrafting(playerId, drafting);
  }, [drafting, handover, playerId]);

  return (
    <>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'flex-start', justifyContent: 'space-between' }}
      >
        <div>{heading}</div>
        <TypedNumber keys={keys} />
      </Stack>
      <NumberPicker label={label} keys={keys} suit={suit} />
      <Stack spacing={0.5} sx={{ mb: 1 }}>
        {hint}
        <NumberKeysHint keys={keys} />
      </Stack>
      <Button
        variant="contained"
        color={color}
        size="large"
        fullWidth
        disabled={!keys.canConfirm}
        loading={saving}
        onClick={submit}
        {...enterHint}
      >
        {submitLabel}
      </Button>
    </>
  );
}
