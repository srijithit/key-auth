import React from 'react';
import { SiteHeader } from '../components/landing/HeroSection';
import { SiteFooter } from '../components/landing/VoicesPricingFaq';

function LegalShell({ label, title, sections }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <SiteHeader />
      <main className="ac-wrap" style={{ paddingTop: 68, paddingBottom: 100, maxWidth: 820 }}>
        <span className="eyebrow">{label}</span>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 500, letterSpacing: '-0.03em', margin: '12px 0 10px' }}>{title}</h1>
        <p style={{ color: '#7d8594', fontSize: 13, marginBottom: 40 }}>Effective date: December 2026 · ADAM CORP KEY AUTH</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {sections.map((s) => (
            <section key={s.h}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, margin: '0 0 8px', color: '#fff' }}>{s.h}</h2>
              <p style={{ margin: 0, color: '#9aa2b1', lineHeight: 1.7 }}>{s.p}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      label="LEGAL"
      title="Terms & Conditions"
      sections={[
        { h: '1. Acceptance of Terms', p: 'By accessing or integrating ADAM CORP KEY AUTH, you agree to comply with applicable laws and use authentication, licensing, and webhook services responsibly.' },
        { h: '2. Credential Stewardship', p: 'Application owners must keep privileged Seller API keys and App Secrets strictly confidential on server-side infrastructure and rotate them immediately if compromised.' },
        { h: '3. Acceptable Use', p: 'You may not use the platform to distribute malware, run unauthorized stress tests, or violate third-party intellectual property.' }
      ]}
    />
  );
}

export function PrivacyPage() {
  return (
    <LegalShell
      label="LEGAL"
      title="Privacy Policy"
      sections={[
        { h: '1. Data Stored Locally', p: 'This self-hosted deployment stores developer accounts, application credentials, license keys, end-user hashes, sessions, and audit logs inside your configured SQLite database.' },
        { h: '2. Password Protection', p: 'All developer and end-user passwords are salted and hashed using bcryptjs. Plaintext passwords are never stored.' },
        { h: '3. Telemetry & Analytics', p: 'No third-party marketing trackers, ad networks, or chat widgets are embedded.' }
      ]}
    />
  );
}

export function GdprPage() {
  return (
    <LegalShell
      label="COMPLIANCE"
      title="GDPR & Data Rights"
      sections={[
        { h: '1. Right to Erasure', p: 'Application owners can permanently delete users, sessions, variables, and entire applications directly from the dashboard with cascading SQLite removal.' },
        { h: '2. Data Portability', p: 'License databases and operational records can be exported to CSV directly from the management console.' }
      ]}
    />
  );
}
