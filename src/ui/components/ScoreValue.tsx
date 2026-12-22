import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { formatScore } from '../i18n/format';

const pop = keyframes`
  0% { transform: scale(1); }
  40% { transform: scale(1.18); }
  100% { transform: scale(1); }
`;

/**
 * A score with its sign and a color, counting up or down to a new value so a
 * change is easy to follow. Positive and negative scores always carry a sign.
 */
export function ScoreValue({
  value,
  colored = true,
  fontSize,
}: {
  colored?: boolean;
  fontSize?: number | string;
  value: number;
}): ReactNode {
  const [shown, setShown] = useState(value);
  const [changed, setChanged] = useState(0);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;

    if (start === value) {
      return undefined;
    }

    from.current = value;
    setChanged((count) => count + 1);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setShown(value);

      return undefined;
    }

    const began = performance.now();
    const duration = 600;
    let frame = 0;

    const step = (now: number): void => {
      const progress = Math.min(1, (now - began) / duration);
      const eased = 1 - (1 - progress) ** 3;

      setShown(Math.round(start + (value - start) * eased));

      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    };

    frame = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  let color = 'text.primary';

  if (colored && value > 0) {
    color = 'success.main';
  } else if (colored && value < 0) {
    color = 'error.main';
  }

  return (
    <Box
      component="span"
      key={changed}
      sx={{
        display: 'inline-block',
        fontVariantNumeric: 'tabular-nums',
        fontWeight: 700,
        color,
        fontSize,
        animation: changed ? `${pop} 450ms ease-out` : undefined,
      }}
    >
      {formatScore(shown)}
    </Box>
  );
}
