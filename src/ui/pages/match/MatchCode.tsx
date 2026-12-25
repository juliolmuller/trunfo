import ContentCopy from '@mui/icons-material/ContentCopy';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useId } from 'react';

import { useFeedback } from '../../components/Feedback';
import { t } from '../../i18n/t';

/**
 * The code people type on the home page to open the match, large enough to read
 * across the table.
 */
export function MatchCode({ code }: { code: string }): ReactNode {
  const { notify } = useFeedback();
  const labelId = useId();

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      notify(t('match.code.copyError'), 'error');

      return;
    }

    notify(t('match.code.copied'), 'success');
  };

  return (
    <Box sx={{ textAlign: { xs: 'center', sm: 'start' } }}>
      <Typography id={labelId} variant="body2" sx={{ opacity: 0.85 }}>
        {t('match.code')}
      </Typography>
      <Stack
        direction="row"
        spacing={0.5}
        sx={{
          'alignItems': 'center',
          'justifyContent': { xs: 'center', sm: 'flex-start' },
          // As wide as what follows the last character (its letter spacing, the gap
          // and the button), so the code itself is centered on a phone. It gives way
          // to a wide code, which would push the button out of the card.
          '&::before': {
            content: '""',
            display: { xs: 'block', sm: 'none' },
            flex: '0 1 56px',
          },
        }}
      >
        <Typography
          role="group"
          aria-labelledby={labelId}
          sx={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '0.15em', lineHeight: 1.2 }}
        >
          {code}
        </Typography>
        <IconButton
          color="inherit"
          aria-label={t('match.code.copy')}
          onClick={() => copy()}
          sx={{ width: 48, height: 48 }}
        >
          <ContentCopy fontSize="small" />
        </IconButton>
      </Stack>
    </Box>
  );
}
