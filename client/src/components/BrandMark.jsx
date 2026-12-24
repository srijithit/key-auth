import React from 'react';

export function AdamAuthMark({ size = 48 }) {
  return (
    <img
      src="/adam-logo.svg?v=2"
      alt="ADAM Auth"
      width={size}
      height={size}
      decoding="async"
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        display: 'block',
        borderRadius: Math.round(size * 0.21)
      }}
    />
  );
}

export function BrandShield({ size = 28 }) {
  return <AdamAuthMark size={size} />;
}

export function BrandLogo({ compact = false }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 9 : 11 }}>
      <AdamAuthMark size={compact ? 26 : 30} />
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
          ADAM Auth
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
