import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

import { t } from '../i18n/t';
import { useKeyboard } from './KeyboardProvider';
import { type NumberKeys } from './useNumberKeys';

/**
 * The number being typed, such as "1_" while it needs another digit.
 */
export function TypedNumber({ keys }: { keys: NumberKeys }): ReactNode {
  const { blocked, problem, typed } = keys.draft;

  if (typed === '') {
    return null;
  }

  return (
    <Box
      aria-hidden
      sx={{
        flexShrink: 0,
        px: 1.25,
        py: 0.25,
        borderRadius: 2,
        bgcolor: 'action.selected',
        fontWeight: 700,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {t('keyboard.typed', { value: blocked && !problem ? `${typed}_` : typed })}
    </Box>
  );
}

function problemText({ draft, range, value }: NumberKeys): null | string {
  switch (draft.problem) {
    case 'empty':
      return t('keyboard.empty');
    case 'notAllowed':
      return t('keyboard.notAllowed', { value: draft.typed || (value ?? '') });
    case 'tooHigh':
      return t('keyboard.tooHigh', { max: range.max });
    case 'tooLow':
      return t('keyboard.tooLow', { min: range.min });
    default:
      return draft.blocked ? t('keyboard.oneMoreDigit') : null;
  }
}

/**
 * How to type the number or, when what was typed doesn't work, why. The reason
 * is also read to screen readers.
 */
export function NumberKeysHint({ keys }: { keys: NumberKeys }): ReactNode {
  const { available, enabled } = useKeyboard();
  const problem = problemText(keys);

  return (
    <>
      <Typography
        role="status"
        variant="body2"
        sx={{ color: keys.draft.problem ? 'error.main' : 'text.secondary', fontWeight: 600 }}
      >
        {problem}
      </Typography>
      {!problem && available && enabled && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('keyboard.numberHint')}
        </Typography>
      )}
    </>
  );
}
