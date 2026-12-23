import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Copy, Smartphone } from 'lucide-react';
import { BrandShield } from '../BrandMark';

const SNIPPETS = {
  JSON: `// Your application configuration
{
  "name":    "AdamGuard Desktop",
  "ownerid": "ADAM9X4K2P",
  "ver":     "1.0"
}

// Your client library handles initialization.
// Using REST directly? Follow the API docs.`,
  cURL: `curl -X POST https://adam-corp-key-auth.vercel.app/api/1.3/ \\
  -H "Content-Type: application/json" \\
  -d '{
    "type": "init",
    "name": "AdamGuard Desktop",
    "ownerid": "ADAM9X4K2P",
    "ver": "1.0"
  }'`,
  JavaScript: `const res = await fetch("https://adam-corp-key-auth.vercel.app/api/1.3/", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    type: "license",
    name: "AdamGuard Desktop",
    ownerid: "ADAM9X4K2P",
    sessionid,
    key: "ADAM-DEMO-2026-KEY1"
  })
});`,
  Python: `import requests

r = requests.post("https://adam-corp-key-auth.vercel.app/api/1.3/", json={
    "type": "init",
    "name": "AdamGuard Desktop",
    "ownerid": "ADAM9X4K2P",
    "ver": "1.0",
})
session_id = r.json()["sessionid"]`
};

export function PoliciesAndBuilders() {
  const [revoked, setRevoked] = useState(false);
  const [lang, setLang] = useState('JSON');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(SNIPPETS[lang]).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <section id="policies" className="ac-wrap ac-section">
        <div className="ac-section-head">
          <div>
            <span className="eyebrow">04 / ACCESS POLICIES</span>
            <h2>
              Your software.
              <span>Your boundaries.</span>
            </h2>
          </div>
          <p>
            Access control continues after login. Apply device rules, manage sessions, and control
            the context in which your app runs.
          </p>
        </div>

        <div className="ac-policy-grid">
          <div className="ac-policy-card">
            <div className="ac-device-stage">
              <div className="ac-device-chip">
                <div className="ac-scanline" aria-hidden="true" />
                <div style={{ fontSize: 28, color: '#aeb8ca' }}>⌘</div>
                <div className="mono" style={{ fontSize: 8.5, letterSpacing: '1.5px', color: '#788296' }}>
                  DEVICE FINGERPRINT
                </div>
                <div className="mono" style={{ fontSize: 11, color: '#eef2f7', letterSpacing: '0.5px' }}>
                  8F2A · 91BC · E043
                </div>
              </div>
              <div className="ac-pill-green" style={{ position: 'absolute', right: 20, bottom: 20 }}>
                → Hardware matched
              </div>
            </div>

            <div>
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7e8695' }}>
                DEVICE CONTROL
              </span>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500, letterSpacing: '-0.025em', margin: '10px 0 8px' }}>
                Keep a key tied to its device.
              </h3>
              <p style={{ margin: 0, color: '#8f96a3', fontSize: 13.5 }}>
                Use hardware ID verification to enforce your application&apos;s device access rules.
              </p>
            </div>
          </div>

          <div className="ac-policy-card">
            <div>
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7e8695' }}>
                SESSION MANAGEMENT
              </span>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1.2, margin: '10px 0 10px' }}>
                Access is a decision.
                <br />
                Keep making it.
              </h3>
              <p style={{ margin: 0, color: '#8f96a3', fontSize: 13.5 }}>
                Review active sessions and take control when a connection should end.
              </p>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#141820',
                  border: `1px solid ${revoked ? '#4b2a2f' : '#2a303b'}`,
                  borderRadius: 10,
                  padding: '14px 16px',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 7, background: '#1e2430', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, color: '#e2e8f0' }}>
                    A
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#fff' }}>AdamGuard desktop</div>
                    <div className="mono" style={{ fontSize: 10.5, color: revoked ? '#f08e99' : '#a6d7bb' }}>
                      {revoked ? 'Session revoked' : 'Session active'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="ac-btn outline-xs"
                  onClick={() => setRevoked((r) => !r)}
                >
                  {revoked ? 'Reset demo' : 'Revoke'}
                </button>
              </div>
              <div style={{ fontSize: 11.5, color: '#78808f', marginTop: 10 }}>
                {revoked
                  ? 'Sample session ended. Access has been withdrawn.'
                  : 'Click Revoke to simulate terminating a live connection.'}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid #22262f', fontSize: 11.5, color: '#8f96a3' }}>
              <span>◈ Signed API responses</span>
              <span>↗ Rules &amp; restrictions</span>
            </div>
          </div>
        </div>
      </section>

      <section id="developers" className="ac-wrap ac-section">
        <div className="ac-dev-grid">
          <div>
            <span className="eyebrow">05 / FOR THE BUILDERS</span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(32px, 3.6vw, 44px)', fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.15, margin: '14px 0 18px' }}>
              Less plumbing.
              <br />
              More shipping.
            </h2>
            <p style={{ color: '#92959d', fontSize: 14, lineHeight: 1.7, marginBottom: 26 }}>
              Use a client library or connect directly to the REST API in any programming language.
              Configure your application name, owner ID, and version; the API handles initialization
              and HMAC response signing automatically.
            </p>
            <Link to="/docs" className="ac-text-link" style={{ marginBottom: 26 }}>
              Read the documentation <ArrowUpRight size={14} />
            </Link>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
              {['Authentication', 'Licensing', 'Variables', 'Webhooks'].map((tag) => (
                <span
                  key={tag}
                  className="mono"
                  style={{
                    fontSize: 10.5,
                    color: '#9aa2b1',
                    border: '1px solid #262b34',
                    background: '#101216',
                    borderRadius: 5,
                    padding: '5px 10px'
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="ac-code-window">
            <div className="ac-code-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="dot-blue" />
                <span>Application configuration</span>
                <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
                  {Object.keys(SNIPPETS).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setLang(k)}
                      style={{
                        background: lang === k ? 'rgba(21,93,252,0.2)' : 'transparent',
                        border: `1px solid ${lang === k ? 'rgba(21,93,252,0.55)' : 'transparent'}`,
                        color: lang === k ? '#8badff' : '#7a8395',
                        borderRadius: 4,
                        padding: '2px 7px',
                        fontSize: 10,
                        cursor: 'pointer'
                      }}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
              <button type="button" className="ac-btn outline-xs" onClick={handleCopy}>
                {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
              </button>
            </div>
            <pre className="ac-code-pre">{SNIPPETS[lang]}</pre>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 18px', borderTop: '1px solid #1f232c', fontSize: 11, color: '#788296' }}>
              <span className="mono">01 / CONFIGURE YOUR APP</span>
              <Link to="/docs" className="ac-text-link" style={{ fontSize: 11 }}>
                View complete integration guide <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="mobile" className="ac-mobile-band ac-section">
        <div className="ac-wrap ac-mobile-grid">
          <div>
            <span className="eyebrow">06 / ADAM CORP ON MOBILE</span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(32px, 3.6vw, 44px)', fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.15, margin: '14px 0 18px' }}>
              Your workspace.
              <br />
              Within reach.
            </h2>
            <p style={{ color: '#92959d', maxWidth: 420, marginBottom: 28 }}>
              Take ADAM CORP KEY AUTH with you. Manage applications, pause builds, generate keys,
              and revoke live sessions from any mobile viewport.
            </p>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <Link to="/app/overview" className="ac-btn ghost" style={{ padding: '11px 18px', gap: 12 }}>
                <Smartphone size={18} />
                <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <span className="mono" style={{ display: 'block', fontSize: 8.5, color: '#8f96a3' }}>WEB APP FOR</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>iOS &amp; Safari</span>
                </span>
              </Link>
              <Link to="/app/overview" className="ac-btn ghost" style={{ padding: '11px 18px', gap: 12 }}>
                <Smartphone size={18} />
                <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <span className="mono" style={{ display: 'block', fontSize: 8.5, color: '#8f96a3' }}>RESPONSIVE FOR</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>Android &amp; Chrome</span>
                </span>
              </Link>
            </div>
          </div>

          <div className="ac-mobile-stage">
            <div className="ac-mobile-ring" aria-hidden="true" />
            <div className="ac-phone">
              <div style={{ width: 64, height: 4, borderRadius: 99, background: '#262d39', margin: '0 auto 6px' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid #1e2430' }}>
                <BrandShield size={18} />
                <span className="mono" style={{ fontSize: 8.5, color: '#a6d7bb' }}>● ONLINE</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={{ background: '#131822', border: '1px solid #242c3b', borderRadius: 8, padding: 10 }}>
                  <div className="mono" style={{ fontSize: 8, color: '#7c879c' }}>APPS</div>
                  <div style={{ fontSize: 19, fontWeight: 600, color: '#fff' }}>2</div>
                </div>
                <div style={{ background: '#131822', border: '1px solid #242c3b', borderRadius: 8, padding: 10 }}>
                  <div className="mono" style={{ fontSize: 8, color: '#7c879c' }}>SESSIONS</div>
                  <div style={{ fontSize: 19, fontWeight: 600, color: '#8badff' }}>3</div>
                </div>
              </div>
              <div style={{ fontSize: 10, color: '#7e889b', marginTop: 4 }} className="mono">
                DASHBOARD
              </div>
              {['Overview', 'Licenses', 'Users', 'Sessions', 'Webhooks', 'Event Logs', 'API Tester'].map((item, i) => (
                <div
                  key={item}
                  style={{
                    fontSize: 11.5,
                    padding: '6px 10px',
                    borderRadius: 6,
                    background: i === 0 ? 'rgba(21,93,252,0.18)' : 'transparent',
                    color: i === 0 ? '#9abaff' : '#9ca3af',
                    border: i === 0 ? '1px solid rgba(21,93,252,0.4)' : '1px solid transparent'
                  }}
                >
                  {item}
                </div>
              ))}
            </div>
            <div className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#788296', marginTop: 22 }}>
              DESKTOP TO MOBILE. SAME PLATFORM.
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
