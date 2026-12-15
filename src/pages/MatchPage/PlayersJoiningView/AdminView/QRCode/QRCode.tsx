import { ContentCopy as CopyIcon } from '@mui/icons-material';
import { Box, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material';
import { type ReactNode, useEffect, useState } from 'react';

export interface QRCodeProps {
  matchKey: string;
}

export function QRCode({ matchKey }: QRCodeProps): ReactNode {
  const [isCopying, setIsCopying] = useState(false);
  const matchURL = `${window.location.href}#${matchKey}`;
  const qrCode = `https://api.qrserver.com/v1/create-qr-code?size=400x400&data=${encodeURIComponent(matchURL)}`;

  useEffect(() => {
    if (!isCopying) {
      return;
    }

    navigator.clipboard.writeText(matchURL);

    const timeout = setTimeout(() => {
      setIsCopying(false);
    }, 1000);

    return (): void => clearTimeout(timeout);
  }, [matchURL, isCopying]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: 1,
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 280,
          aspectRatio: 1 / 1,
        }}
        component="img"
        src={qrCode}
        alt="código QR"
      />

      <Typography sx={{ mt: 4 }} variant="subtitle1">
        Chave do Jogo:
      </Typography>

      <Typography
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          borderRadius: 2,
          bgcolor: 'grey',
          p: [0.5, 1],
          color: 'black',
          fontWeight: 700,
          letterSpacing: 4,
        }}
        component="span"
        variant="h4"
      >
        <code>{matchKey}</code>

        <IconButton
          sx={{ color: 'black' }}
          disabled={isCopying}
          size="small"
          onClick={() => setIsCopying(true)}
        >
          {isCopying ? (
            <CircularProgress color="inherit" size={24} />
          ) : (
            <Tooltip placement="right" title="Copiar URL">
              <CopyIcon />
            </Tooltip>
          )}
        </IconButton>
      </Typography>
    </Box>
  );
}
