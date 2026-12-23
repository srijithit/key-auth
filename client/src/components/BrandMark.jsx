import React from 'react';

export function BrandShield({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#101318" stroke="#252932" strokeWidth="2" />
      <path
        d="M32 11L50 18.5V31.5C50 42.6 42.3 50.8 32 54C21.7 50.8 14 42.6 14 31.5V18.5L32 11Z"
        fill="#155dfc"
        fillOpacity="0.18"
        stroke="#155dfc"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M25.5 39L32 23L38.5 39M27.8 34.5H36.2"
        stroke="#eef2ff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="19.5" r="2" fill="#8badff" />
    </svg>
  );
}

export function BrandLogo({ compact = false }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 9 : 11 }}>
      <BrandShield size={compact ? 26 : 30} />
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: compact ? 13 : 14.5,
            letterSpacing: '-0.02em',
            color: '#fff'
          }}
        >
          ADAM CORP
        </span>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 500,
            fontSize: compact ? 8.5 : 9,
            letterSpacing: '0.2em',
            color: '#8badff',
            marginTop: 2
          }}
        >
          KEY AUTH
        </span>
      </span>
    </span>
  );
}
