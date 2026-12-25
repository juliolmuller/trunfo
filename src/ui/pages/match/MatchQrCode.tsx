import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { QRCodeSVG } from 'qrcode.react';
import { type ReactNode } from 'react';

import { t } from '../../i18n/t';
import { matchUrl } from './matchUrl';

/**
 * The link of the match as a QR code, for the people at the table to scan from
 * the owner's screen. It stays dark on white in both themes, with the quiet
 * zone of 4 modules the standard asks for, so every camera reads it.
 */
export function MatchQrCode({ matchId }: { matchId: string }): ReactNode {
  return (
    <Box sx={{ textAlign: { xs: 'center', sm: 'start' } }}>
      <Typography variant="body2" sx={{ opacity: 0.85, mb: 1 }}>
        {t('match.qrCode.hint')}
      </Typography>
      <Box
        sx={{
          'width': 192,
          'maxWidth': '100%',
          'mx': { xs: 'auto', sm: 0 },
          'borderRadius': 1,
          'overflow': 'hidden',
          '& svg': { display: 'block', width: '100%', height: 'auto' },
        }}
      >
        <QRCodeSVG value={matchUrl(matchId)} level="M" marginSize={4} title={t('match.qrCode')} />
      </Box>
    </Box>
  );
}
