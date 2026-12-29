import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type ReactNode } from 'react';

export interface Figure {
  hint?: string;
  label: string;
  value: string;
}

/**
 * Numbers with their names, as many in a row as the card has room for.
 */
export function FigureList({ figures }: { figures: readonly Figure[] }): ReactNode {
  return (
    // The card can be half the page, so its own width says how many fit in a row.
    <Box sx={{ containerType: 'inline-size' }}>
      <Box
        component="dl"
        sx={{
          display: 'grid',
          gridTemplateColumns: { 'xs': 'repeat(2, 1fr)', '@480': 'repeat(4, 1fr)' },
          gap: 2,
          m: 0,
        }}
      >
        {figures.map(({ hint, label, value }) => (
          <div key={label}>
            <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
              {label}
            </Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: '1.2rem', fontWeight: 700 }}>
              {value}
            </Typography>
            {hint && (
              <Typography
                component="dd"
                variant="caption"
                sx={{
                  m: 0,
                  color: 'text.secondary',
                  display: 'block',
                  overflowWrap: 'anywhere',
                }}
              >
                {hint}
              </Typography>
            )}
          </div>
        ))}
      </Box>
    </Box>
  );
}
