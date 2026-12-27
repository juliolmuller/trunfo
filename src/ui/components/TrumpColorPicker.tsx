import CasinoOutlined from '@mui/icons-material/CasinoOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { keyframes } from '@mui/material/styles';
import ToggleButton from '@mui/material/ToggleButton';
import { type ReactNode, useState } from 'react';

import { drawTrumpColor } from '~/domain/trumpColor';
import { DECK_COLORS, type DeckColor } from '~/domain/types';

import { t } from '../i18n/t';
import { LiveAnnouncer } from './LiveAnnouncer';
import { ColorCard } from './TrumpColorLabel';

const flip = keyframes`
  from { transform: perspective(300px) rotateY(180deg) scale(0.8); }
`;

export interface TrumpColorPickerProps {
  /**
   * Whether the color can't be changed, as while it is being saved.
   */
  disabled?: boolean;
  /**
   * The id of the element that names the group.
   */
  labelledBy: string;
  onChange: (color: DeckColor | null) => void;
  value: DeckColor | null;
}

/**
 * Picks one of the four colors of the deck, draws one, or leaves the hand
 * without any. Pressing the chosen color again keeps it, so a double tap or an
 * Enter doesn't clear it.
 */
export function TrumpColorPicker({
  disabled = false,
  labelledBy,
  onChange,
  value,
}: TrumpColorPickerProps): ReactNode {
  // Counted, so drawing the same color again still shows that it was drawn.
  const [draws, setDraws] = useState(0);
  const [drawn, setDrawn] = useState<DeckColor | null>(null);

  const pick = (color: DeckColor | null): void => {
    setDrawn(null);
    onChange(color);
  };

  const draw = (): void => {
    const color = drawTrumpColor(Math.random);

    setDraws(draws + 1);
    setDrawn(color);
    onChange(color);
  };

  return (
    <Stack spacing={1.5}>
      <Box
        role="group"
        aria-labelledby={labelledBy}
        sx={{
          display: 'grid',
          // Two by two on phones, where the names don't fit side by side.
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {DECK_COLORS.map((color) => (
          <ToggleButton
            key={color}
            value={color}
            color="primary"
            disabled={disabled}
            selected={value === color}
            onChange={() => pick(color)}
            sx={{
              flexDirection: { xs: 'row', sm: 'column' },
              justifyContent: { xs: 'flex-start', sm: 'center' },
              gap: { xs: 1.25, sm: 0.75 },
              px: { xs: 1.5, sm: 0.5 },
              py: { xs: 0.75, sm: 1.25 },
              textTransform: 'none',
              color: 'text.primary',
              // The choice also shows in the outline, not by the tint alone.
              outline: value === color ? '2px solid' : 'none',
              outlineColor: 'primary.main',
              outlineOffset: '-2px',
            }}
          >
            <Box
              key={drawn === color ? draws : 0}
              sx={{ animation: drawn === color ? `${flip} 420ms ease-out` : 'none' }}
            >
              <ColorCard color={color} width={28} />
            </Box>
            {t(`trumpColor.${color}`)}
          </ToggleButton>
        ))}
      </Box>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'center' }}>
        <Button
          variant="outlined"
          disabled={disabled}
          startIcon={<CasinoOutlined />}
          onClick={draw}
        >
          {t('trumpColor.draw')}
        </Button>
        <Button disabled={disabled || value === null} onClick={() => pick(null)}>
          {t('trumpColor.clear')}
        </Button>
      </Stack>
      {/* The space at the end makes the same color drawn twice in a row a new
        message, so it is read again. */}
      <LiveAnnouncer
        message={
          drawn
            ? `${t('trumpColor.drawn', { color: t(`trumpColor.${drawn}`) })}${draws % 2 ? '' : '\u00A0'}`
            : ''
        }
      />
    </Stack>
  );
}
