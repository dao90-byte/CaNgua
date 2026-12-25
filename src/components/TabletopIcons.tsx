import React from 'react';
import type { DieValue, PlayerEmblem, TrackTileType } from '../game/types';

// Traditional Asian/Vietnamese dice: faces 1 and 4 use crimson red pips!
const PIP_COORDS: Record<DieValue, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export const DieFaceSvg: React.FC<{
  value: DieValue;
  size?: number;
  selected?: boolean;
  className?: string;
}> = ({ value, size = 34, selected = false, className = '' }) => {
  const isRedFace = value === 1 || value === 4;
  const pipColor = isRedFace ? '#C82820' : '#1E1A17';
  const pipRadius = value === 1 ? 13 : 8.5;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="20"
        fill={selected ? '#FFFDF7' : '#F4EEE1'}
        stroke={selected ? '#D97706' : '#C5B79E'}
        strokeWidth={selected ? '6' : '4'}
      />
      <rect
        x="10"
        y="10"
        width="80"
        height="80"
        rx="14"
        fill="none"
        stroke="rgba(255,255,255,0.7)"
        strokeWidth="2"
      />
      {PIP_COORDS[value].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r={pipRadius} fill={pipColor} />
      ))}
    </svg>
  );
};

// Classic Vietnamese Cờ Cá Ngựa sculpted horse pawn token!
export const HorsePawnSvg: React.FC<{
  color: string;
  horseNumber?: number;
  size?: number;
  shielded?: boolean;
  active?: boolean;
  className?: string;
}> = ({
  color,
  horseNumber,
  size = 30,
  shielded = false,
  active = false,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={`shrink-0 drop-shadow ${className}`}
      aria-hidden="true"
    >
      {/* Shield ring or Active ring */}
      {shielded && (
        <circle
          cx="20"
          cy="20"
          r="18.2"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.6"
          strokeDasharray="5 2.5"
        />
      )}
      {active && !shielded && (
        <circle cx="20" cy="20" r="18.2" fill="none" stroke="#FBBF24" strokeWidth="2.8" />
      )}

      {/* Lacquer base medallion */}
      <circle cx="20" cy="20" r="15.2" fill={color} stroke="#16100C" strokeWidth="2.4" />
      <circle
        cx="20"
        cy="20"
        r="12.6"
        fill="none"
        stroke="rgba(255,255,255,0.38)"
        strokeWidth="1.2"
      />

      {/* Crisp Chess-Knight Horse Head silhouette */}
      <path
        d="M14 28.5H26.5V26.2C25.2 25 24.5 23.2 24.8 20.6C25.2 17.6 24.5 14.5 22.4 12.6C21.3 11.6 19.7 11.1 18.2 11.3L16.7 9.4L15.8 11.9C14.1 13.1 12.8 15.1 12.3 17.1C12 18.4 12.8 19.4 14 19.4L16.3 18.9C17.2 18.7 17.7 19.5 17.2 20.3C15.9 22.1 14.5 24.2 14 26.4V28.5Z"
        fill="#FFFDF7"
        stroke="#16100C"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Eye */}
      <circle cx="17.2" cy="14.9" r="1.1" fill={color} />

      {/* Number badge in bottom-right corner */}
      {horseNumber !== undefined && (
        <g transform="translate(27, 27)">
          <circle cx="0" cy="0" r="6.5" fill="#16100C" stroke="#FFFDF7" strokeWidth="1.2" />
          <text
            x="0"
            y="2.7"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="800"
            fill="#FBBF24"
            fontFamily="monospace"
          >
            {horseNumber}
          </text>
        </g>
      )}
    </svg>
  );
};

export const PawnTokenSvg: React.FC<{
  color: string;
  emblem: PlayerEmblem;
  size?: number;
  shielded?: boolean;
  active?: boolean;
  className?: string;
}> = ({ color, size = 28, shielded = false, active = false, className = '' }) => (
  <HorsePawnSvg
    color={color}
    size={size}
    shielded={shielded}
    active={active}
    className={className}
  />
);

export const TrackTileIcon: React.FC<{
  type: TrackTileType;
  disabledSafe?: boolean;
  className?: string;
}> = ({ type, disabledSafe = false, className = 'w-4 h-4' }) => {
  switch (type) {
    case 'start_gate':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5 19V5h11l-2.5 4L16 13H5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'safe_star':
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${className} ${disabledSafe ? 'opacity-35' : ''}`}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3l2.6 5.4 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.4l1.1-6L3.4 9.2l6-.8L12 3z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {disabledSafe && (
            <path d="M4 4l16 16" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
          )}
        </svg>
      );
    case 'turbo':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M7 17l5-5-5-5M13 17l5-5-5-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'twist':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M13 2L4.5 13h6.5L10 22l9.5-11.5H13L13 2z" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'mine_pad':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="11" cy="14" r="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
          <path d="M15.5 9.5L18 7m1-3l1 2m-4-1l1.5 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'duel':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5 19l14-14M15 5h4v4M19 19L5 5M9 5H5v4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'taixiu':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="3" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
          <rect x="10" y="10" width="11" height="11" rx="2.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2" />
          <circle cx="13.5" cy="13.5" r="1.2" fill="currentColor" />
          <circle cx="17.5" cy="17.5" r="1.2" fill="currentColor" />
        </svg>
      );
    default:
      return null;
  }
};

export const TitleEmblemSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 560 128"
    className={className}
    role="img"
    aria-label="Cờ Cá Ngựa Lật Kèo"
  >
    <defs>
      <filter id="horseTitleShadow" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#020512" floodOpacity="0.82" />
      </filter>
      <linearGradient id="cosmosWordGold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="52%" stopColor="#E9D29C" />
        <stop offset="100%" stopColor="#C084FC" />
      </linearGradient>
    </defs>
    {/* Left Cosmic Horse Medallion + Twin Starlight Dice Crest */}
    <g transform="translate(8, 12)" filter="url(#horseTitleShadow)">
      <circle cx="48" cy="50" r="42" fill="#11183A" stroke="#7DD3FC" strokeWidth="3.2" />
      <circle cx="48" cy="50" r="35" fill="none" stroke="rgba(233,210,156,0.45)" strokeWidth="1.2" />
      {/* Sculpted horse silhouette */}
      <path
        d="M32 72H64V66.5C60.5 63.5 59 58.5 59.8 52C60.8 44 58.8 36 53.5 31C50.8 28.5 46.8 27.2 42.8 27.6L39 22.8L36.5 29.2C32 32.5 28.8 37.5 27.6 42.8C26.8 46.2 29 48.8 32 48.8L38 47.4C40.2 46.9 41.5 49 40.2 51C36.8 55.6 33.2 61 32 66.8V72Z"
        fill="#F1F5FF"
      />
      <circle cx="40.5" cy="36.5" r="2.6" fill="#38BDF8" />
      {/* Small overlapping starlight die */}
      <g transform="translate(66, 56) rotate(12 18 18)">
        <rect x="0" y="0" width="36" height="36" rx="8" fill="#F1F5FF" stroke="#E9D29C" strokeWidth="2.2" />
        <circle cx="10" cy="10" r="3.4" fill="#E11D48" />
        <circle cx="26" cy="10" r="3.4" fill="#E11D48" />
        <circle cx="10" cy="26" r="3.4" fill="#E11D48" />
        <circle cx="26" cy="26" r="3.4" fill="#E11D48" />
      </g>
    </g>
    {/* Wordmark */}
    <g transform="translate(122, 0)" filter="url(#horseTitleShadow)">
      <text
        x="0"
        y="58"
        fill="#F1F5FF"
        fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
        fontWeight="800"
        fontSize="50"
        letterSpacing="-1"
      >
        CỜ CÁ NGỰA
      </text>
      <text
        x="2"
        y="104"
        fill="url(#cosmosWordGold)"
        fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
        fontWeight="800"
        fontSize="36"
        letterSpacing="2.2"
      >
        VŨ TRỤ · LẬT KÈO
      </text>
    </g>
  </svg>
);
