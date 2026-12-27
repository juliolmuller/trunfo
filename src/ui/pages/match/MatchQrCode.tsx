import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { QRCodeSVG } from 'qrcode.react';
import { type ReactNode } from 'react';

import { t } from '../../i18n/t';
import { matchJoinUrl } from './matchUrl';

/**
 * The link of the match with its code as a QR code, for people to scan from the
 * screen of someone at the table and join without typing. It stays dark on
 * white in both themes, with the quiet zone of 4 modules the standard asks for,
 * so every camera reads it.
 */
export function MatchQrCode({ code, matchId }: { code: string; matchId: string }): ReactNode {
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
        <QRCodeSVG
          value={matchJoinUrl(matchId, code)}
          level="M"
          marginSize={4}
          title={t('match.qrCode')}
        />
      </Box>
    </Box>
  );
}
