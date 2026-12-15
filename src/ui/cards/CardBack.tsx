import { useTheme } from '@mui/material/styles';
import { type ReactNode, useId } from 'react';

/**
 * The back of a card: table felt with a lattice and a "T" monogram.
 */
export function CardBack(): ReactNode {
  const theme = useTheme();
  const id = useId().replaceAll(':', '');

  return (
    <svg viewBox="104 118 852 1284" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}felt`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#226b4d" />
          <stop offset="0.55" stopColor="#174f38" />
          <stop offset="1" stopColor="#0f3a29" />
        </linearGradient>
        <pattern
          id={`${id}lattice`}
          width="64"
          height="64"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M0 0H64M0 0V64" stroke="#e9d9b4" strokeOpacity=".18" strokeWidth="5" />
        </pattern>
      </defs>
      <rect
        x="116"
        y="129"
        width="829"
        height="1259"
        rx="109"
        fill="#f4ecde"
        stroke="#cbbda6"
        strokeWidth="2.2"
      />
      <rect x="150" y="163" width="761" height="1191" rx="80" fill={`url(#${id}felt)`} />
      <rect x="150" y="163" width="761" height="1191" rx="80" fill={`url(#${id}lattice)`} />
      <rect
        x="196"
        y="209"
        width="669"
        height="1099"
        rx="52"
        fill="none"
        stroke="#e9d9b4"
        strokeOpacity=".55"
        strokeWidth="6"
      />
      <circle
        cx="530"
        cy="758"
        r="170"
        fill="#0f3a29"
        stroke="#e9d9b4"
        strokeOpacity=".8"
        strokeWidth="8"
      />
      <text
        x="530"
        y="758"
        dy="0.02em"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#f3e3bd"
        fontFamily={theme.typography.numeral.fontFamily}
        fontWeight={700}
        fontSize={230}
      >
        T
      </text>
    </svg>
  );
}
