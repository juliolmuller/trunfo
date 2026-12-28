import { useTheme } from '@mui/material/styles';
import { type ReactNode, useId } from 'react';

import { type Suit } from '../theme/theme';

export interface CardFaceProps {
  /**
   * Leave out the corner indices, for small sizes where they turn into noise.
   */
  simple?: boolean;
  suit: Suit;
  /**
   * The numeral printed on the card: a card number or a bid.
   */
  value: number | string;
}

/**
 * Ivory face of an Elfer Raus card, after the prototype in the issue (GPT
 * version).
 */
export function CardFace({ value, suit, simple = false }: CardFaceProps): ReactNode {
  const theme = useTheme();
  const id = useId().replaceAll(':', '');
  // A suit too light to read on ivory keeps its color at every size and gets an
  // outline instead of a darker ink.
  const outlineColor = theme.palette.suitOutline[suit];
  const outlined = outlineColor !== undefined;
  const ink = (simple && !outlined ? theme.palette.suitText : theme.palette.suit)[suit];
  const outline = outlined ? { stroke: outlineColor, strokeLinejoin: 'round' as const } : {};
  const text = String(value);
  const fontSize = text.length > 2 ? 440 : 610;
  const numeral = (
    <text
      x="0"
      y="0"
      dy="-0.06em"
      textAnchor="middle"
      dominantBaseline="central"
      fill={ink}
      fontFamily={theme.typography.numeral.fontFamily}
      fontWeight={500}
      fontSize={fontSize}
      {...outline}
      strokeWidth={outlined ? 24 : undefined}
      style={{ fontVariantNumeric: 'lining-nums', paintOrder: 'stroke' }}
    >
      {text}
    </text>
  );

  return (
    <svg viewBox="104 118 852 1284" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f0e5" />
          <stop offset="0.28" stopColor="#d8cbb6" />
          <stop offset="0.52" stopColor="#fffaf0" />
          <stop offset="0.78" stopColor="#d7c9b3" />
          <stop offset="1" stopColor="#f4ecde" />
        </linearGradient>
        <radialGradient id={`${id}paper`} cx="49%" cy="48%" r="73%">
          <stop offset="0" stopColor="#fffdf7" />
          <stop offset="0.64" stopColor="#fbf7ee" />
          <stop offset="0.9" stopColor="#f4eee2" />
          <stop offset="1" stopColor="#eee5d7" />
        </radialGradient>
        <linearGradient id={`${id}edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cdbfa8" stopOpacity=".58" />
          <stop offset=".08" stopColor="#fff" stopOpacity="0" />
          <stop offset=".88" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#b9a88d" stopOpacity=".48" />
        </linearGradient>
        <symbol id={`${id}num`} overflow="visible">
          {numeral}
        </symbol>
      </defs>

      <rect
        x="116"
        y="129"
        width="829"
        height="1259"
        rx="109"
        fill={`url(#${id}rim)`}
        stroke="#cbbda6"
        strokeWidth="2.2"
      />
      <rect
        x="121"
        y="134"
        width="819"
        height="1249"
        rx="101"
        fill={`url(#${id}paper)`}
        stroke="#e2d8c7"
        strokeWidth="2.5"
      />
      <rect
        x="124"
        y="137"
        width="813"
        height="1243"
        rx="98"
        fill="none"
        stroke="#fffdf7"
        strokeOpacity=".75"
        strokeWidth="2.2"
      />
      <rect
        x="122"
        y="135"
        width="817"
        height="1247"
        rx="96"
        fill={`url(#${id}edge)`}
        opacity=".24"
      />

      {!simple && (
        <g>
          <use href={`#${id}num`} transform="translate(238.5 234.5) scale(0.18)" />
          <use href={`#${id}num`} transform="translate(821.5 234.5) scale(0.18)" />
          <use href={`#${id}num`} transform="translate(238.5 1283.5) rotate(180) scale(0.18)" />
          <use href={`#${id}num`} transform="translate(821.5 1283.5) rotate(180) scale(0.18)" />
        </g>
      )}

      {simple ? (
        // Small cards (bids, pickers) keep a single numeral, big enough to read at a glance.
        <use
          href={`#${id}num`}
          transform={`translate(530 ${text.length > 1 ? 790 : 770}) scale(${text.length > 1 ? 1.15 : 1.45})`}
        />
      ) : (
        <>
          <use href={`#${id}num`} transform="translate(530 513.7) scale(1 0.955)" />
          <rect
            x="184"
            y="754"
            width="690"
            height="10"
            rx="4"
            fill={ink}
            {...outline}
            strokeWidth={outlined ? 6 : undefined}
          />
          <use href={`#${id}num`} transform="translate(530 1004.3) rotate(180) scale(1 0.955)" />
        </>
      )}
    </svg>
  );
}
